// What the interface does: each form against every answer /api/enquiry can give
// (a success is shown only for { ok: true }), the honeypot, the published
// addresses and statutory details, field purposes and the privacy note, a
// keyboard-only submission, the mobile menu and the skip link.
// The route is stubbed in the browser, so the server needs no mail configuration
// and nothing is sent.
// usage: node e2e/behave.mjs <baseUrl>
import { baseUrl, launch, tally, PAGES, PUBLISHED } from "./lib.mjs";
const base = baseUrl();
const { ok, finish } = tally();

const b = await launch();

// ---- 1. the three forms: exact outbound payload, success state, failure states --
const FORMS = [
  { path: "/contact", kind: "contact",
    fill: { name: "Test Person", email: "test@example.com", company: "Acme", message: "hello" }, select: ["engagement_type", "Not sure yet"] },
  { path: "/enquiries", kind: "enquiry",
    fill: { name: "Test Person", email: "test@example.com", company: "Acme", message: "hello" } },
  { path: "/testimonials", kind: "testimonial",
    fill: { name: "Test Person", email: "test@example.com", role: "CTO", company: "Acme", testimonial: "great" },
    select: ["engagement", "Other"], select2: ["permission", "Yes, publish anonymously"] },
];
// What the route can answer, and what the visitor must be told for each.
// "200 but not ok" is the false-success case: it must NEVER show the success state.
const OUTCOMES = [
  { name: "success", status: 200, body: { ok: true } },
  { name: "delivery failed (502)", status: 502, body: { error: "delivery_failed" }, text: /could not be delivered, so nothing was sent/ },
  { name: "not configured (503)", status: 503, body: { error: "not_configured" }, text: /could not be delivered, so nothing was sent/ },
  { name: "invalid (400)", status: 400, body: { error: "invalid", fields: ["email"] }, text: /details were not accepted/ },
  { name: "rate limited (429)", status: 429, body: { error: "rate_limited" }, text: /several messages from this connection/ },
  { name: "200 without ok:true", status: 200, body: {}, text: /could not be delivered, so nothing was sent/ },
  { name: "200 with a non-JSON body", status: 200, raw: "<html>", text: /could not be delivered, so nothing was sent/ },
  { name: "network failure", abort: true, text: /did not reach the site, so nothing was sent/ },
];
for (const f of FORMS) {
  console.log(`\n${f.path}`);
  for (const outcome of OUTCOMES) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage();
    let posted = null, web3 = 0;
    await p.route("**/api.web3forms.com/**", (r) => { web3++; r.abort(); });
    await p.route("**/api/enquiry", async (route) => {
      posted = { body: route.request().postData() || "", type: route.request().headers()["content-type"] };
      if (outcome.abort) return route.abort();
      await route.fulfill({ status: outcome.status, contentType: outcome.raw ? "text/html" : "application/json", body: outcome.raw ?? JSON.stringify(outcome.body) });
    });
    await p.goto(base + f.path, { waitUntil: "networkidle" });
    for (const [k, v] of Object.entries(f.fill)) await p.fill(`[name="${k}"]`, v);
    if (f.select) await p.selectOption(`[name="${f.select[0]}"]`, f.select[1]);
    if (f.select2) await p.selectOption(`[name="${f.select2[0]}"]`, f.select2[1]);
    await p.click('button[type="submit"]');
    await p.waitForTimeout(500);
    console.log(`  [${outcome.name}]`);
    ok(web3 === 0, "nothing was sent to a third-party form service");
    if (outcome.name === "success") {
      ok(posted !== null && /application\/json/.test(posted.type), "a JSON POST reached /api/enquiry");
      const j = posted ? JSON.parse(posted.body || "{}") : { fields: {} };
      ok(j.kind === f.kind, `kind is "${f.kind}"`);
      for (const [k, v] of Object.entries(f.fill)) ok(j.fields[k] === v, `field "${k}" sent`);
      if (f.select) ok(j.fields[f.select[0]] === f.select[1], `select "${f.select[0]}" sent`);
      if (f.select2) ok(j.fields[f.select2[0]] === f.select2[1], `select "${f.select2[0]}" sent`);
      ok(!("access_key" in j) && !("subject" in j), "no access key and no client-chosen subject in the payload");
      ok(!j.botcheck, "honeypot is empty for a human");
      ok(await p.locator('[role="status"]').count() === 1, "success message is announced (role=status)");
      ok((await p.locator("form").count()) === 0, "form is replaced by the success state");
      ok(await p.evaluate(() => document.activeElement?.getAttribute("role")) === "status", "focus moves to the success message");
      const stored = await p.evaluate(() => Object.keys(localStorage).length + Object.keys(sessionStorage).length);
      ok(stored === 0 && (await ctx.cookies()).length === 0, "sending stores nothing on the device (no cookies, no storage)");
    } else {
      ok(await p.locator('[role="status"]').count() === 0, "success is NOT shown");
      ok((await p.locator("form").count()) === 1, "the form stays so the visitor can retry");
      ok(await p.locator('form [role="alert"]').count() === 1, "an alert is shown");
      // Read only what is there: a missing alert or form is a failure to report,
      // not a reason to wait out a timeout and stop the run.
      const alert = p.locator('form [role="alert"]');
      const txt = (await alert.count()) ? await alert.first().innerText() : "";
      ok(outcome.text.test(txt), "the reason matches the failure");
      ok(/contact@invisionsolutions\.co\.uk/.test(txt), "fallback email address (contact@) is shown");
      const first = p.locator(`[name="${Object.keys(f.fill)[0]}"]`);
      const kept = (await first.count()) ? await first.inputValue() : null;
      ok(kept === Object.values(f.fill)[0], "what the visitor typed is kept");
    }
    await ctx.close();
  }
}

// ---- 2. honeypot present and hidden on every form -------------------------------
console.log("\nhoneypot");
for (const path of ["/contact", "/enquiries", "/testimonials"]) {
  const p = await (await b.newContext()).newPage();
  await p.goto(base + path, { waitUntil: "networkidle" });
  const hp = p.locator('input[name="botcheck"]');
  ok((await hp.count()) === 1 && !(await hp.isVisible()), `${path}: botcheck present and not visible`);
}

// ---- 2b. published addresses: each on the page meant for it, icon where it stands alone
console.log("\npublished addresses");
const A = (box) => PUBLISHED[box];
for (const [path, addr, wantIcon] of [
  ["/", A("contact"), true], ["/contact", A("contact"), true], ["/testimonials", A("contact"), true],
  ["/enquiries", A("info"), true], ["/enquiries", A("billing"), false],
  ["/services", A("contact"), false],
  ["/privacy", A("admin"), false], ["/cookies", A("admin"), false], ["/accessibility", A("admin"), false],
  ["/terms", A("info"), false], ["/terms", A("admin"), false], ["/terms", A("billing"), false],
]) {
  const p = await (await b.newContext()).newPage();
  await p.goto(base + path, { waitUntil: "networkidle" });
  const r = await p.evaluate((addr) => {
    const a = document.querySelector(`main a[href="mailto:${addr}"]`);
    const svg = a?.querySelector("svg");
    return { found: !!a, name: a?.textContent.trim(), hasIcon: !!svg, hidden: svg?.getAttribute("aria-hidden") };
  }, addr);
  ok(r.found, `${path}: ${addr} is linked`);
  ok(r.hasIcon === wantIcon, `${path}: ${addr} ${wantIcon ? "has" : "has no"} envelope icon`);
  ok(r.name === addr, `${path}: the link's text is the address it opens`);
  if (wantIcon) ok(r.hidden === "true", `${path}: the icon is hidden from assistive technology`);
}
// Every address anywhere in a page is one the site publishes, and every page
// shows the statutory details. The count of other addresses is reported, not the
// addresses themselves, so a leak is not repeated in a public CI log.
const SOCIAL = ["https://www.linkedin.com/company/invisionsolutionsltd/", "https://github.com/zerotrustdavid"];
for (const path of PAGES) {
  const p = await (await b.newContext()).newPage();
  await p.goto(base + path, { waitUntil: "networkidle" });
  const html = await p.content();
  const addresses = new Set(html.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? []);
  const others = [...addresses].filter((x) => !Object.values(PUBLISHED).includes(x)).length;
  ok(others === 0, `${path}: every address in the page is a published one (${others} other)`);
  const f = await p.evaluate(() => {
    const foot = document.querySelector("footer");
    const links = [...foot.querySelectorAll('a[href^="mailto:"]')].map((a) => ({ href: a.getAttribute("href"), name: a.textContent.trim(), icon: a.querySelector("svg")?.getAttribute("aria-hidden") }));
    const legal = [...foot.querySelectorAll('nav[aria-label="Legal"] a')].map((a) => a.getAttribute("href"));
    const social = [...foot.querySelectorAll('a[target="_blank"]')].map((a) => a.getAttribute("href"));
    const org = [...document.querySelectorAll('script[type="application/ld+json"]')]
      .flatMap((s) => { try { const j = JSON.parse(s.textContent); return j["@graph"] ?? [j]; } catch { return []; } })
      .find((n) => String(n["@id"] ?? "").endsWith("#organisation"));
    return { text: foot.innerText, links, legal, social, sameAs: org?.sameAs ?? null };
  });
  ok(/Invision Solutions Ltd/.test(f.text) && /company number 16056944/.test(f.text) && /England and Wales/.test(f.text), `${path}: footer has name, number and where registered`);
  ok(/Registered office:\s*The Filaments\s*Gore Street\s*Salford\s*M3 5FP\s*England/.test(f.text), `${path}: footer has the registered office`);
  for (const addr of [A("contact"), A("info")]) {
    const l = f.links.find((x) => x.href === "mailto:" + addr);
    ok(l && l.name === addr && l.icon === "true", `${path}: footer links ${addr} with a hidden envelope icon`);
  }
  ok(JSON.stringify(f.legal) === JSON.stringify(["/privacy", "/terms", "/cookies", "/accessibility"]), `${path}: footer links all four legal pages`);
  // Only profiles that exist. The Instagram account was closed in December 2026;
  // a link to a dead handle can be claimed by anyone who registers it.
  ok(JSON.stringify(f.social) === JSON.stringify(SOCIAL), `${path}: footer social links are LinkedIn and GitHub only (${f.social.length})`);
  if (path === "/" || f.sameAs !== null) ok(JSON.stringify(f.sameAs) === JSON.stringify(SOCIAL), `${path}: structured data sameAs lists the same profiles`);
}

// Addresses must never break mid-word in the footer at tablet and desktop widths.
for (const w of [768, 1024, 1280, 1440, 1920]) {
  const p = await (await b.newContext({ viewport: { width: w, height: 900 } })).newPage();
  await p.goto(base + "/", { waitUntil: "networkidle" });
  const lines = await p.evaluate(() => [...document.querySelectorAll('footer a[href^="mailto:"] span')].map((s) => ({ t: s.textContent, n: s.getClientRects().length, h: s.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(s).lineHeight) })));
  for (const l of lines) ok(l.h < l.lh * 1.5, `${w}px: footer ${l.t} sits on one line (${Math.round(l.h)}px tall)`);
}

// ---- 2c. forms: purpose of each field, privacy note where data is collected, keyboard alone
console.log("\nforms: autocomplete, privacy note, keyboard");
for (const path of ["/contact", "/enquiries", "/testimonials"]) {
  const p = await (await b.newContext()).newPage();
  await p.goto(base + path, { waitUntil: "networkidle" });
  const r = await p.evaluate(() => ({
    ac: Object.fromEntries([...document.querySelectorAll("form input:not([name=botcheck])")].map((i) => [i.name, i.getAttribute("autocomplete")])),
    note: [...document.querySelectorAll("form p")].map((x) => ({ t: x.textContent, href: x.querySelector("a")?.getAttribute("href") })).find((x) => /privacy notice/.test(x.t)),
    submit: document.querySelector('form button[type="submit"]')?.textContent.trim(),
  }));
  ok(r.ac.name === "name" && r.ac.email === "email" && r.ac.company === "organization", `${path}: name, email and company declare their purpose (${JSON.stringify(r.ac)})`);
  if ("role" in r.ac) ok(r.ac.role === "organization-title", `${path}: role declares its purpose`);
  ok(r.note && r.note.href === "/privacy" && /never for marketing/i.test(r.note.t), `${path}: privacy note beside the button links to /privacy`);
  ok(r.submit && r.submit.length > 4 && r.submit !== "Send" && r.submit !== "Submit", `${path}: the button says what it does ("${r.submit}")`);
}
// Keyboard only, on every form: focus the first field, then Tab through the rest,
// typing into text fields and choosing with ArrowDown in selects, and send with Enter.
for (const path of ["/contact", "/enquiries", "/testimonials"]) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  let posted = null;
  await p.route("**/api/enquiry", async (route) => { posted = route.request().postData(); await route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }); });
  await p.goto(base + path, { waitUntil: "networkidle" });
  // The visible fields in document order: what Tab should visit.
  const fields = await p.evaluate(() =>
    [...document.querySelectorAll("form input, form select, form textarea")]
      .filter((e) => e.name !== "botcheck" && e.offsetParent !== null)
      .map((e) => ({ id: e.id, name: e.name, tag: e.tagName })));
  await p.focus("#" + fields[0].id);
  const order = [];
  const typed = {};
  for (const f of fields) {
    order.push(await p.evaluate(() => document.activeElement?.id));
    if (f.tag === "SELECT") await p.keyboard.press("ArrowDown");
    else { typed[f.name] = f.name === "email" ? "kb@example.com" : `typed ${f.name}`; await p.keyboard.type(typed[f.name]); }
    await p.keyboard.press("Tab");
  }
  const onButton = await p.evaluate(() => document.activeElement?.getAttribute("type"));
  ok(fields.length >= 4 && JSON.stringify(order) === JSON.stringify(fields.map((f) => f.id)), `${path}: Tab moves through the fields in order (${order.join(" > ")})`);
  ok(onButton === "submit", `${path}: Tab from the last field reaches the send button`);
  await p.keyboard.press("Enter");
  await p.waitForTimeout(500);
  const j = posted ? JSON.parse(posted) : null;
  const sent = j && fields.every((f) => (f.tag === "SELECT" ? Boolean(j.fields[f.name]) : j.fields[f.name] === typed[f.name]));
  ok(sent, `${path}: a keyboard-only submission sends every field, including the selects`);
  ok(await p.evaluate(() => document.activeElement?.getAttribute("role")) === "status", `${path}: after sending, focus is on the confirmation`);
  await ctx.close();
}

// ---- 3. mobile menu + skip link + keyboard ------------------------------------
console.log("\nnavigation");
const m = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await m.goto(base + "/", { waitUntil: "networkidle" });
ok((await m.locator("#mobile-nav").count()) === 0, "mobile menu starts closed");
const toggle = m.getByRole("button", { name: "Open menu" });
await toggle.click();
ok((await m.locator("#mobile-nav").isVisible()) && (await m.getByRole("button", { name: "Close menu" }).getAttribute("aria-expanded")) === "true", "menu opens, aria-expanded=true");
ok((await m.locator("#mobile-nav").getByRole("link", { name: "Contact", exact: true }).getAttribute("href")) === "/contact", "mobile menu has a Contact link to /contact");
await m.locator("#mobile-nav").getByRole("link", { name: "Services" }).click();
await m.waitForURL("**/services");
ok((await m.locator("#mobile-nav").count()) === 0, "menu closes after choosing a link");
const k = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
await k.goto(base + "/", { waitUntil: "networkidle" });
const deskContact = k.locator('header nav[aria-label="Main"]').getByRole("link", { name: "Contact", exact: true });
ok((await deskContact.isVisible()) && (await deskContact.getAttribute("href")) === "/contact", "header has a visible Contact link to /contact");
// The desktop nav first appears at 1024px (lg) and gains the button at 1280px (xl).
// At each width: no sideways scroll, the nav clears the logo, and no link wraps.
for (const width of [1024, 1279, 1280]) {
  const narrow = await (await b.newContext({ viewport: { width, height: 800 } })).newPage();
  await narrow.goto(base + "/", { waitUntil: "networkidle" });
  const fit = await narrow.evaluate(() => {
    const header = document.querySelector("header[data-site-header]");
    const nav = header.querySelector('nav[aria-label="Main"]').getBoundingClientRect();
    const logo = header.querySelector('a[href="/"]').getBoundingClientRect();
    const wrapped = [...header.querySelectorAll('nav[aria-label="Main"] a')]
      .filter((a) => a.offsetParent !== null)
      .filter((a) => { const r = document.createRange(); r.selectNodeContents(a); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1; })
      .map((a) => a.textContent.trim());
    return { gap: Math.round(nav.left - logo.right), right: nav.right, width: innerWidth, scroll: document.documentElement.scrollWidth, wrapped };
  });
  ok(fit.right <= fit.width && fit.scroll <= fit.width && fit.gap >= 24 && fit.wrapped.length === 0,
    `header nav fits at ${width}px (gap to logo ${fit.gap}px, scroll width ${fit.scroll}, wrapped: ${fit.wrapped.join(", ") || "none"})`);
}
await k.keyboard.press("Tab");
ok((await k.evaluate(() => document.activeElement?.textContent?.trim())) === "Skip to content", "first Tab stop is the skip link");
await k.keyboard.press("Enter");
ok((await k.evaluate(() => document.activeElement?.id)) === "main", "skip link moves focus to <main>");

await b.close();
finish("all behaviour checks pass");
