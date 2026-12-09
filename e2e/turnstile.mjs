// Cloudflare Turnstile on the forms, in whichever mode the build is in.
//
//   E2E_TURNSTILE=off  the build has no TURNSTILE_SITE_KEY. Nothing of Turnstile
//                      may appear: no widget, no Cloudflare origin in the CSP,
//                      no Turnstile wording in the legal pages.
//   E2E_TURNSTILE=on   the build uses Cloudflare's published test keys
//                      (site key 1x00000000000000000000AA, which always passes,
//                      and secret 1x0000000000000000000000000000000AA). The
//                      widget must render on the three form pages and nowhere
//                      else, its token must travel with the form and be reset
//                      after every answer, a blocked widget must stop the form,
//                      and the route must refuse a submission without a token
//                      and accept Cloudflare's test token.
//
// The route is stubbed in the browser for the form flows, as in behave.mjs, so
// nothing is sent. The two direct calls to the real route stop at Turnstile or
// at the missing mail key, so nothing is sent there either.
// usage: E2E_TURNSTILE=on|off node e2e/turnstile.mjs <baseUrl>
import { baseUrl, launch, tally, PAGES } from "./lib.mjs";

const base = baseUrl();
const mode = process.env.E2E_TURNSTILE;
if (mode !== "on" && mode !== "off") {
  console.error("set E2E_TURNSTILE=on or E2E_TURNSTILE=off");
  process.exit(2);
}
const ON = mode === "on";
const CF = "https://challenges.cloudflare.com";
const FORM_PAGES = ["/contact", "/enquiries", "/testimonials"];
const t = tally();
// Exact comparisons only: a substring test would also accept a lookalike host.
const originOf = (url) => { try { return new URL(url).origin; } catch { return ""; } };
const browser = await launch();

// Pages are loaded to "load", not "networkidle": a page with the widget never
// goes idle, because the widget keeps talking to Cloudflare.
const settle = (page) => page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});

// Fill every visible required field with something valid.
async function fill(page) {
  for (const el of await page.locator("form [required]").all()) {
    const tag = await el.evaluate((e) => e.tagName);
    const type = await el.getAttribute("type");
    if (tag === "SELECT") await el.selectOption({ index: 1 });
    else await el.fill(type === "email" ? "ada@example.com" : "Ada");
  }
}
const tokenOf = (page) =>
  page.evaluate(() => document.querySelector('[data-turnstile] input[name="cf-turnstile-response"]')?.value ?? "");
async function waitForToken(page, ms = 30_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await tokenOf(page);
    if (v) return v;
    await page.waitForTimeout(250);
  }
  return "";
}

console.log(`Turnstile ${mode}`);
const ctx = await browser.newContext();

for (const route of PAGES) {
  const page = await ctx.newPage();
  const cf = [];
  page.on("request", (r) => originOf(r.url()) === CF && cf.push(r.url()));
  const resp = await page.goto(base + route, { waitUntil: "load" });
  await settle(page);
  const csp = resp.headers()["content-security-policy"] ?? "";
  // The sources of one directive, as exact tokens.
  const directive = (name) => (csp.split(";").map((d) => d.trim().split(/\s+/)).find((d) => d[0] === name) ?? []).slice(1);
  const isForm = FORM_PAGES.includes(route);
  const widgets = await page.locator("[data-turnstile]").count();

  t.ok(widgets === (ON && isForm ? 1 : 0), `${route}: ${widgets} Turnstile widget(s)`);
  const lists = (name) => directive(name).some((source) => source === CF);
  t.ok(lists("script-src") === ON && lists("frame-src") === ON,
    `${route}: CSP ${ON ? "allows" : "does not list"} ${CF} in script-src and frame-src`);
  t.ok(!lists("connect-src"), `${route}: connect-src does not allow Cloudflare`);
  if (!(ON && isForm)) t.ok(cf.length === 0, `${route}: no request to ${CF} (${cf.length})`);
  else {
    const token = await waitForToken(page);
    t.ok(token.length > 0, `${route}: the widget produced a token`);
    // The widget's iframe sits in a shadow root, so look at the page's frames.
    t.ok(page.frames().some((f) => originOf(f.url()) === CF), `${route}: the widget's frame is from ${CF}`);
  }
  await page.close();
}

// The legal pages describe Turnstile exactly when it is on.
for (const [route, phrase] of [
  ["/privacy", "Turnstile Privacy Addendum"],
  ["/cookies", "The form check: Cloudflare Turnstile"],
  ["/cookies", "cf.turnstile.u"],
  ["/accessibility", "Cloudflare Turnstile"],
]) {
  const page = await ctx.newPage();
  await page.goto(base + route, { waitUntil: "domcontentloaded" });
  const has = (await page.locator("main").innerText()).includes(phrase);
  t.ok(has === ON, `${route}: "${phrase}" ${ON ? "present" : "absent"}`);
  await page.close();
}

if (ON) {
  // A submission carries the widget's token, and the widget is reset afterwards
  // whatever the answer, because a token is good for one use only.
  for (const [route, status, body, expect] of [
    ["/contact", 200, { ok: true }, "success"],
    ["/enquiries", 403, { error: "challenge" }, "did not pass"],
  ]) {
    const page = await ctx.newPage();
    let sent = null;
    await page.route("**/api/enquiry", async (r) => {
      sent = r.request().postDataJSON();
      await r.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    });
    await page.goto(base + route, { waitUntil: "load" });
    const token = await waitForToken(page);
    // Count resets. Cloudflare's test token is always the same string, so a
    // reset cannot be seen in the token itself.
    await page.evaluate(() => {
      const api = window.turnstile;
      window.__resets = 0;
      const reset = api.reset.bind(api);
      api.reset = (...a) => { window.__resets++; return reset(...a); };
    });
    await fill(page);
    await page.locator('form button[type="submit"]').click();
    await page.waitForTimeout(1500);
    t.ok(sent?.turnstile === token && token !== "", `${route}: the form sent the widget's token`);
    if (expect === "success") {
      t.ok(await page.locator('[role="status"]').isVisible(), `${route}: success shown for { ok: true }`);
    } else {
      const alert = await page.locator('form [role="alert"]').innerText().catch(() => "");
      t.ok(alert.includes(expect), `${route}: a 403 challenge answer shows the reason ("${alert.split("\n").pop()}")`);
      const resets = await page.evaluate(() => window.__resets);
      const again = await waitForToken(page);
      t.ok(resets >= 1 && again !== "", `${route}: the widget was reset (${resets}) and issued a token again`);
    }
    await page.close();
  }

  // Cloudflare unreachable (a blocker, say): the form says so and sends nothing.
  {
    const page = await ctx.newPage();
    let posted = false;
    await page.route(`${CF}/**`, (r) => r.abort());
    await page.route("**/api/enquiry", (r) => {
      posted = true;
      return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' });
    });
    await page.goto(base + "/testimonials", { waitUntil: "load" });
    await fill(page);
    await page.locator('form button[type="submit"]').click();
    await page.waitForTimeout(800);
    const alert = await page.locator('form [role="alert"]').innerText().catch(() => "");
    t.ok(!posted, "/testimonials: with Cloudflare blocked, nothing was posted");
    t.ok(alert.includes("could not load"), `/testimonials: with Cloudflare blocked, the form says why ("${alert.split("\n").pop()}")`);
    t.ok(!(await page.locator('[role="status"]').isVisible()), "/testimonials: with Cloudflare blocked, no success shown");
    await page.close();
  }

  // The real route. No token: refused before anything else. Cloudflare's test
  // token: accepted by Turnstile, then stopped by the missing mail key (503),
  // which proves the check passed without sending anything.
  const post = (extra) =>
    fetch(base + "/api/enquiry", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base },
      body: JSON.stringify({ kind: "enquiry", fields: { name: "Ada", email: "ada@example.com", message: "Hello." }, ...extra }),
    }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => ({})) }));
  const none = await post({});
  t.ok(none.status === 403 && none.body.error === "challenge", `route: no token is refused (${none.status} ${JSON.stringify(none.body)})`);
  const dummy = await post({ turnstile: "XXXX.DUMMY.TOKEN.XXXX" });
  t.ok(dummy.status === 503 && dummy.body.error === "not_configured",
    `route: Cloudflare's test token passes Turnstile and stops at the missing mail key (${dummy.status} ${JSON.stringify(dummy.body)})`);
}

await browser.close();
t.finish(`Turnstile ${mode}: all checks passed`);
