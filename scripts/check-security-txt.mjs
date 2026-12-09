#!/usr/bin/env node
/**
 * Is the live security.txt valid, and far enough from expiring? Issue #61.
 *
 * `Expires` in /.well-known/security.txt is computed at build time, 300 days
 * ahead (src/app/.well-known/security.txt/route.ts), so every deploy refreshes
 * it and it lapses only after about ten months without one. Tooling treats an
 * expired security.txt as absent. This reads the file from the public domain
 * and fails when fewer than MIN_DAYS remain, which leaves time to redeploy.
 * With the default of 90 days, that is about seven months after the last
 * deploy.
 *
 * It also fails if the file is missing, is not plain text, or lacks what
 * RFC 9116 requires: a Contact, exactly one Expires that parses and is less
 * than a year out, and a Canonical that names this file on this site.
 *
 * It begins with a self-test against a throwaway local server, in which a valid
 * file must pass and each fault must fail. If the self-test does not behave,
 * nothing after it is trusted and the run exits 2.
 *
 * Modes:
 *   --check       (default) self-test, then read the live file, retrying while
 *                 it cannot be read (Cloudflare challenges the first requests
 *                 from GitHub's runners).
 *   --self-test   the self-test alone.
 *
 * Environment:
 *   MIN_DAYS                    days that must remain (default 90).
 *   ATTEMPTS, INTERVAL_SECONDS  retry budget while unreadable (default 6 x 30s).
 *   BASE_URL                    read this server instead of the live site.
 *   NOW                         an ISO date to stand in for today, to show the
 *                               failure on purpose (e.g. a date 250 days ahead).
 */
import http from "node:http";
import { appendFileSync } from "node:fs";

const SITE = "https://www.invisionsolutions.co.uk";
const ROUTE = "/.well-known/security.txt";
const DAY = 24 * 60 * 60 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const days = (ms) => Math.floor(ms / DAY);

/** Reads the file. Returns { text } or { reason, unreadable }. */
async function readLive(base) {
  let res;
  try {
    res = await fetch(base + ROUTE, {
      cache: "no-store",
      headers: { "cache-control": "no-cache", "user-agent": "invisionsolutions-security-txt-check" },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    return { reason: `no answer from ${base} (${error.cause?.code || error.name})`, unreadable: true };
  }
  if (res.headers.get("cf-mitigated") === "challenge") {
    return { reason: "Cloudflare challenged the request, so the file could not be read", unreadable: true };
  }
  if (!res.ok) return { reason: `${ROUTE} answered HTTP ${res.status}` };
  if (!(res.headers.get("content-type") || "").startsWith("text/plain")) {
    return { reason: `${ROUTE} is not served as text/plain (${res.headers.get("content-type")})` };
  }
  return { text: await res.text() };
}

/** Checks the text. Returns { ok, message }. */
export function judge(text, { site, now, minDays }) {
  const fields = text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const i = line.indexOf(":");
      return i > 0 ? [line.slice(0, i).trim().toLowerCase(), line.slice(i + 1).trim()] : [line, ""];
    });
  const all = (name) => fields.filter(([k]) => k === name).map(([, v]) => v);

  const contacts = all("contact");
  if (contacts.length === 0) return { ok: false, message: "security.txt has no Contact." };
  const canonical = all("canonical");
  if (!canonical.includes(site + ROUTE)) {
    return { ok: false, message: `security.txt has no Canonical of ${site + ROUTE} (${JSON.stringify(canonical)}).` };
  }
  const expires = all("expires");
  if (expires.length !== 1) return { ok: false, message: `security.txt has ${expires.length} Expires fields; it needs exactly one.` };
  const when = Date.parse(expires[0]);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(expires[0]) || Number.isNaN(when)) {
    return { ok: false, message: `security.txt Expires does not parse (${JSON.stringify(expires[0])}).` };
  }
  const left = days(when - now);
  if (when <= now) return { ok: false, message: `security.txt expired on ${expires[0]}. Redeploy production to refresh it.` };
  if (when - now > 366 * DAY) return { ok: false, message: `security.txt Expires is ${left} days out; RFC 9116 asks for less than a year.` };
  if (left < minDays) {
    return { ok: false, message: `security.txt expires in ${left} days (${expires[0]}), under the ${minDays}-day margin. Redeploy production to refresh it.` };
  }
  return { ok: true, message: `security.txt is valid and expires in ${left} days (${expires[0]}).` };
}

/** Reads and judges, retrying only while the file cannot be read. */
async function check(base, site, { attempts, intervalMs, now, minDays }) {
  let last;
  for (let i = 1; i <= attempts; i++) {
    const live = await readLive(base);
    if (live.text !== undefined) return judge(live.text, { site, now, minDays });
    last = `Could not read ${ROUTE}: ${live.reason}.`;
    if (!live.unreadable) break;
    if (i < attempts) {
      console.log(`Attempt ${i} of ${attempts}: ${last} Trying again in ${intervalMs / 1000}s.`);
      await sleep(intervalMs);
    }
  }
  return { ok: false, message: last };
}

async function selfTest() {
  let respond = () => {};
  const server = http.createServer((req, res) => respond(req, res));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const now = Date.parse("2027-01-01T00:00:00Z");
  const iso = (d) => new Date(now + d * DAY).toISOString();
  const file = (expires, extra = {}) =>
    [
      extra.contact ?? "Contact: mailto:security@example.com",
      ...(expires === null ? [] : [].concat(expires).map((e) => `Expires: ${e}`)),
      "Preferred-Languages: en",
      extra.canonical ?? `Canonical: ${base}${ROUTE}`,
    ].join("\n") + "\n";
  const text = (body, type = "text/plain; charset=utf-8", status = 200, headers = {}) => (req, res) => {
    res.writeHead(status, { "content-type": type, ...headers });
    res.end(body);
  };
  const lateAnswer = () => {
    let served = 0;
    return (req, res) =>
      served++ === 0 ? text("challenge", "text/html", 403, { "cf-mitigated": "challenge" })(req, res) : text(file(iso(300)))(req, res);
  };
  const opts = { attempts: 1, intervalMs: 0, now, minDays: 90 };
  const cases = [
    ["a fresh file passes (300 days left)", text(file(iso(300))), true, opts],
    ["exactly the margin passes (90 days left)", text(file(iso(90))), true, opts],
    ["under the margin fails (89 days left)", text(file(iso(89))), false, opts],
    ["an expired file fails", text(file(iso(-1))), false, opts],
    ["more than a year out fails", text(file(iso(400))), false, opts],
    ["no Expires fails", text(file(null)), false, opts],
    ["two Expires fail", text(file([iso(300), iso(200)])), false, opts],
    ["an Expires that does not parse fails", text(file("next year")), false, opts],
    ["no Contact fails", text(file(iso(300), { contact: "" })), false, opts],
    ["a wrong Canonical fails", text(file(iso(300), { canonical: "Canonical: https://elsewhere.example/.well-known/security.txt" })), false, opts],
    ["a 404 fails", text("not found", "text/plain", 404), false, opts],
    ["an HTML page fails", text("<html></html>", "text/html"), false, opts],
    ["a Cloudflare challenge fails", text("challenge", "text/html", 403, { "cf-mitigated": "challenge" }), false, opts],
    ["a challenge then the file passes on retry", lateAnswer(), true, { ...opts, attempts: 2 }],
  ];

  let bad = 0;
  for (const [name, handler, want, o] of cases) {
    respond = handler;
    const got = await check(base, base, o);
    const fine = got.ok === want;
    if (!fine) bad++;
    console.log(`  ${fine ? "pass" : "FAIL"}  ${name}  (${got.message})`);
  }
  server.close();
  return bad;
}

const mode = process.argv[2] || "--check";
console.log("Self-test");
const bad = await selfTest();
if (bad) {
  console.log(`\nThe self-test failed (${bad}), so a result from this check could not be trusted.`);
  process.exit(2);
}
if (mode === "--self-test") process.exit(0);

const now = process.env.NOW ? Date.parse(process.env.NOW) : Date.now();
if (Number.isNaN(now)) {
  console.log(`NOW does not parse: ${JSON.stringify(process.env.NOW)}`);
  process.exit(2);
}
// BASE_URL reads a local build instead; its Canonical still names the live site.
const result = await check(process.env.BASE_URL || SITE, SITE, {
  attempts: Number(process.env.ATTEMPTS || 6),
  intervalMs: Number(process.env.INTERVAL_SECONDS || 30) * 1000,
  now,
  minDays: Number(process.env.MIN_DAYS || 90),
});
console.log(`\n${result.ok ? "PASS" : "FAIL"}: ${result.message}${process.env.NOW ? ` (as if today were ${process.env.NOW})` : ""}`);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### security.txt\n\n${result.ok ? "Pass" : "Fail"}: ${result.message}\n`);
}
if (!result.ok && process.env.GITHUB_ACTIONS) console.log(`::error title=security.txt::${result.message}`);
process.exit(result.ok ? 0 : 1);
