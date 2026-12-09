#!/usr/bin/env node
/**
 * Does the live site serve the tip of `main`? Issue #50.
 *
 * The site reports the commit it was built from at /version.json. This reads
 * that from the public domain, reads the tip of `main` from GitHub, and fails
 * if they differ. A Vercel "Redeploy" of an older deployment keeps the old
 * commit, so this is what catches the live domain being moved back onto stale
 * code while `main` itself is correct.
 *
 * It begins with a self-test against a throwaway local server: a matching
 * commit must pass, and a different commit, a 404, a Cloudflare challenge and a
 * missing commit must each fail. If the self-test does not behave, nothing
 * after it is trusted and the run exits 2.
 *
 * Modes:
 *   --check       (default) self-test, then compare, retrying for a while so a
 *                 build still in progress after a merge is not reported as a
 *                 regression.
 *   --probe       self-test, then reads of the live site until one gets an
 *                 answer (default 6 x 30s). Fails only if none does (blocked,
 *                 challenged, no answer).
 *                 Used on pull requests, where a mismatch with `main` is normal.
 *   --self-test   the self-test alone.
 *
 * Environment:
 *   EXPECT_COMMIT  compare with this commit instead of the tip of `main`.
 *                  Entering a wrong one is how the failure is shown on purpose.
 *   ATTEMPTS, INTERVAL_SECONDS  retry budget for --check (default 20 x 30s).
 *                  With EXPECT_COMMIT set, it still retries while the site
 *                  cannot be read, but a commit read that differs fails at
 *                  once, so the failure is the mismatch and not something else.
 *
 * Needs no token: the site and the repository are both public.
 */
import http from "node:http";
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";

const SITE = "https://www.invisionsolutions.co.uk";
const ROUTE = "/version.json";
const REPO = process.env.GITHUB_REPOSITORY || "zerotrustdavid/invisionsolutions";
const SHA = /^[0-9a-f]{40}$/;

const short = (sha) => (sha ? sha.slice(0, 7) : "none");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Reads the commit a site reports. Returns { commit } or { reason }. */
async function readLive(base) {
  let res;
  try {
    res = await fetch(base + ROUTE, {
      cache: "no-store",
      headers: {
        "cache-control": "no-cache",
        "user-agent": "invisionsolutions-live-commit-check",
      },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    return { reason: `no answer from ${base} (${error.cause?.code || error.name})` };
  }

  // Cloudflare marks a challenge with this header. A challenge page is HTML
  // with a 403, and must never be mistaken for the site itself.
  if (res.headers.get("cf-mitigated") === "challenge") {
    return { reason: "Cloudflare challenged the request, so the site could not be read" };
  }
  if (!res.ok) {
    return { reason: `${ROUTE} answered HTTP ${res.status}`, status: res.status };
  }
  if (!(res.headers.get("content-type") || "").includes("application/json")) {
    return { reason: `${ROUTE} did not answer with JSON` };
  }

  let body;
  try {
    body = await res.json();
  } catch {
    return { reason: `${ROUTE} answered with JSON that does not parse` };
  }
  if (typeof body?.commit !== "string" || !SHA.test(body.commit)) {
    return { reason: `${ROUTE} reports no commit (${JSON.stringify(body?.commit ?? null)})` };
  }
  return { commit: body.commit };
}

/** The tip of `main`, read from GitHub at the moment of asking. */
function mainTip() {
  const out = execFileSync(
    "git",
    ["ls-remote", `https://github.com/${REPO}.git`, "refs/heads/main"],
    { encoding: "utf8", timeout: 30_000 },
  );
  const sha = out.split(/\s+/)[0];
  if (!SHA.test(sha)) throw new Error(`could not read the tip of main: ${JSON.stringify(out)}`);
  return sha;
}

/**
 * Compares, retrying until they match or the budget runs out. The expected
 * commit is re-read on every attempt, so a merge landing mid-check is followed.
 */
async function check(base, expected, { attempts, intervalMs, stopOnMismatch = false }) {
  let last;
  for (let i = 1; i <= attempts; i++) {
    const want = expected();
    const live = await readLive(base);
    if (live.commit && live.commit === want) {
      return { ok: true, message: `The live site serves ${short(live.commit)}, the expected commit.` };
    }
    last = live.commit
      ? `The live site serves ${short(live.commit)} but the expected commit is ${short(want)}.`
      : `Could not read the live commit: ${live.reason}. Expected ${short(want)}.`;
    // The site was read and reports another commit: when testing the failure
    // on purpose there is nothing to wait for.
    if (live.commit && stopOnMismatch) break;
    if (i < attempts) {
      console.log(`Attempt ${i} of ${attempts}: ${last} Trying again in ${intervalMs / 1000}s.`);
      await sleep(intervalMs);
    }
  }
  return { ok: false, message: last };
}

/** Exercises readLive and check end to end against a local server. */
async function selfTest() {
  const A = "a".repeat(40);
  const B = "b".repeat(40);
  let respond = () => {};
  const server = http.createServer((req, res) => respond(req, res));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  const json = (commit) => (req, res) => {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ commit }));
  };
  const once = { attempts: 1, intervalMs: 0 };

  // Changes the reported commit after the first request, to prove a retry
  // picks up a build that finishes while the check is waiting.
  const lateBuild = () => {
    let served = 0;
    return (req, res) => json(served++ === 0 ? B : A)(req, res);
  };

  const cases = [
    ["a matching commit passes", json(A), true, once],
    ["a different commit fails", json(B), false, once],
    ["a missing commit fails", json(null), false, once],
    ["a short commit fails", json("abc1234"), false, once],
    ["a 404 fails", (req, res) => { res.writeHead(404); res.end(); }, false, once],
    [
      "a Cloudflare challenge fails",
      (req, res) => {
        res.writeHead(403, { "content-type": "text/html", "cf-mitigated": "challenge" });
        res.end("<html>Just a moment...</html>");
      },
      false,
      once,
    ],
    [
      "an HTML page with status 200 fails",
      (req, res) => { res.writeHead(200, { "content-type": "text/html" }); res.end("<html></html>"); },
      false,
      once,
    ],
    ["a build that finishes during the retry passes", lateBuild(), true, { attempts: 2, intervalMs: 10 }],
    [
      "with stopOnMismatch, a mismatch fails without waiting for a later build",
      lateBuild(),
      false,
      { attempts: 2, intervalMs: 10, stopOnMismatch: true },
    ],
    [
      "with stopOnMismatch, a challenge is still retried",
      (() => {
        let n = 0;
        return (req, res) => {
          if (n++ === 0) {
            res.writeHead(403, { "content-type": "text/html", "cf-mitigated": "challenge" });
            return res.end();
          }
          json(A)(req, res);
        };
      })(),
      true,
      { attempts: 3, intervalMs: 10, stopOnMismatch: true },
    ],
  ];

  const wrong = [];
  for (const [name, handler, shouldPass, budget] of cases) {
    respond = handler;
    const { ok } = await check(base, () => A, budget);
    console.log(`  ${ok === shouldPass ? "ok  " : "WRONG"} ${name}`);
    if (ok !== shouldPass) wrong.push(name);
  }
  server.close();

  if (wrong.length) {
    console.error(`Self-test failed: ${wrong.join("; ")}. The check cannot be trusted.`);
    process.exit(2);
  }
  console.log("Self-test passed.\n");
}

function report(ok, message) {
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${ok ? "Pass" : "**Fail**"}: ${message}\n`);
  }
  if (ok) {
    console.log(message);
  } else {
    // ::error:: puts the message on the run's summary page as well as the log.
    console.log(`::error title=Live site is not serving main::${message}`);
    process.exitCode = 1;
  }
}

const mode = (process.argv[2] || "--check").replace(/^--/, "");

console.log("Self-test");
await selfTest();
if (mode === "self-test") process.exit(0);

if (mode === "probe") {
  // Cloudflare has challenged the first requests from a fresh runner and then
  // let later ones through, so one refused read is not yet an answer.
  const attempts = Number(process.env.ATTEMPTS) || 6;
  const intervalMs = (Number(process.env.INTERVAL_SECONDS) || 30) * 1000;
  let live;
  for (let i = 1; i <= attempts; i++) {
    live = await readLive(SITE);
    if (live.commit || live.status === 404 || i === attempts) break;
    console.log(`Attempt ${i} of ${attempts}: ${live.reason}. Trying again in ${intervalMs / 1000}s.`);
    await sleep(intervalMs);
  }
  if (live.commit) {
    report(true, `${SITE} is readable from here and reports ${short(live.commit)}.`);
  } else if (live.status === 404) {
    report(true, `${SITE} is readable from here; ${ROUTE} is not deployed yet (HTTP 404).`);
  } else {
    report(false, `${SITE} could not be read from here: ${live.reason}.`);
  }
} else if (mode === "check") {
  const pinned = (process.env.EXPECT_COMMIT || "").trim().toLowerCase();
  if (pinned && !SHA.test(pinned)) {
    report(false, `EXPECT_COMMIT must be a full 40-character commit, not ${JSON.stringify(pinned)}.`);
  } else {
    const attempts = Number(process.env.ATTEMPTS) || 20;
    const intervalMs = (Number(process.env.INTERVAL_SECONDS) || 30) * 1000;
    if (pinned) console.log(`Comparing with ${short(pinned)}, entered by hand, not the tip of main.`);
    const { ok, message } = await check(SITE, pinned ? () => pinned : mainTip, {
      attempts,
      intervalMs,
      stopOnMismatch: Boolean(pinned),
    });
    report(ok, message);
  }
} else {
  console.error(`Unknown mode --${mode}. Use --check, --probe or --self-test.`);
  process.exit(2);
}
