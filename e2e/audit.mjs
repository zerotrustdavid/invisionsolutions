// Mechanical checks across every page, colour scheme and width: axe (WCAG 2.2 AA
// and best practice), sideways scrolling, one h1, no invisible text, a real 404,
// and nothing stored on the device and no request to another origin, because
// /cookies and /privacy say there are none. One origin is allowed, and only
// where it is described: Cloudflare's Turnstile check, on a page that shows the
// widget (a build with TURNSTILE_SITE_KEY). Storage is read in every frame,
// Turnstile's included, because the cookie policy covers those too.
// usage: node e2e/audit.mjs <baseUrl>
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { baseUrl, launch, PAGES } from "./lib.mjs";
const require = createRequire(import.meta.url);
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const base = baseUrl();
const ROUTES = [...PAGES, "/does-not-exist"];
const WIDTHS = [320, 390, 768, 1024, 1280, 1440];
const SCHEMES = ["light", "dark"];

const browser = await launch();
let problems = 0;
const axeSeen = new Map();
const origins = new Set();
const TURNSTILE = "https://challenges.cloudflare.com";
const turnstileFrom = new Set(); // routes that requested Turnstile's origin
const widgetOn = new Set(); // routes that show the widget
const cookies = new Set();
const storage = new Set();
// Storage described on /cookies, and only possible when the build has Turnstile on.
const DESCRIBED = new Set(["localStorage:cf.turnstile.u (https://challenges.cloudflare.com)"]);

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    let current = "";
    page.on("request", (r) => {
      const o = new URL(r.url()).origin;
      origins.add(o);
      if (o === TURNSTILE) turnstileFrom.add(current);
    });
    const consoleErrors = [];
    page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
    for (const route of ROUTES) {
      current = route;
      // A page with Cloudflare's widget never goes network-idle (the widget keeps
      // talking to Cloudflare), so wait for load and give idle a bounded chance.
      const resp = await page.goto(base + route, { waitUntil: "load" });
      await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
      if (await page.locator("[data-turnstile]").count()) widgetOn.add(route);
      const tag = `${scheme}/${width}px ${route}`;

      // 1. horizontal overflow: the page must not scroll sideways
      const over = await page.evaluate(() => ({
        sw: document.documentElement.scrollWidth, iw: window.innerWidth,
        wide: [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1).slice(0, 3).map((e) => e.tagName + "." + String(e.className).slice(0, 40)),
      }));
      if (over.sw > over.iw) { problems++; console.log(`OVERFLOW  ${tag}: scrollWidth ${over.sw} > ${over.iw}  ${over.wide.join(" | ")}`); }

      // 2. exactly one h1
      const h1 = await page.evaluate(() => document.querySelectorAll("h1").length);
      if (h1 !== 1) { problems++; console.log(`H1 COUNT  ${tag}: ${h1}`); }

      // 3. nothing invisible: no element a human would expect to see at opacity 0
      const hidden = await page.evaluate(() => [...document.querySelectorAll("main h1,main h2,main h3,main p")].filter((e) => getComputedStyle(e).opacity === "0").length);
      if (hidden) { problems++; console.log(`INVISIBLE ${tag}: ${hidden} text blocks at opacity 0`); }

      // 4. axe (only on a representative width pair, to keep it quick)
      if (width === 1440 || width === 390) {
        await page.evaluate(AXE);
        const res = await page.evaluate(async () => (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help })));
        for (const v of res) {
          const k = v.id + "|" + v.help;
          if (!axeSeen.has(k)) axeSeen.set(k, { ...v, where: [] });
          axeSeen.get(k).where.push(tag);
        }
      }
      // 5. nothing stored on the device (PECR covers every kind of storage, not only cookies)
      for (const frame of page.frames()) {
        const where = new URL(frame.url() || base).origin;
        const st = await frame.evaluate(async () => [
          ...Object.keys(localStorage).map((k) => "localStorage:" + k),
          ...Object.keys(sessionStorage).map((k) => "sessionStorage:" + k),
          ...((await indexedDB.databases?.()) ?? []).map((d) => "indexedDB:" + d.name),
        ]).catch(() => []);
        st.forEach((x) => storage.add(`${x} (${where})`));
      }
      if (route === "/does-not-exist" && resp.status() !== 404) { problems++; console.log(`404 PAGE  ${tag}: status ${resp.status()}`); }
    }
    if (consoleErrors.length) console.log(`console errors at ${scheme}/${width}:`, [...new Set(consoleErrors)].slice(0, 3));
    for (const c of await ctx.cookies()) cookies.add(`${c.name} (${c.domain})`);
    await ctx.close();
  }
}
await browser.close();

console.log("\n=== axe violations (wcag2a/2aa/21/22aa + best practice) ===");
if (!axeSeen.size) console.log("none");
for (const v of axeSeen.values()) { problems++; console.log(`${v.impact.padEnd(8)} ${v.id}: ${v.help}  x${v.where.length} (e.g. ${v.where.slice(0, 2).join("; ")})`); }
console.log("\n=== third-party origins contacted ===");
console.log([...origins].join(", "));
console.log("=== cookies set ===");
console.log(cookies.size ? [...cookies].join(", ") : "none");
console.log("=== other storage on the device ===");
console.log(storage.size ? [...storage].join(", ") : "none");
const self = new URL(base).origin;
const foreign = [...origins].filter((o) => o !== self && o !== TURNSTILE && !o.startsWith("data:") && o !== "null");
const misplaced = [...turnstileFrom].filter((r) => !widgetOn.has(r));
if (misplaced.length) { problems++; console.log(`TURNSTILE LOADED WITHOUT A WIDGET on: ${misplaced.join(", ")}`); }
if (foreign.length) { problems++; console.log(`THIRD-PARTY ORIGINS: ${foreign.join(", ")}`); }
if (cookies.size) { problems++; console.log("COOKIES SET"); }
const undescribed = [...storage].filter((x) => !DESCRIBED.has(x));
if (undescribed.length) { problems++; console.log(`STORAGE NOT DESCRIBED ON /cookies: ${undescribed.join(", ")}`); }
console.log(`\nTOTAL PROBLEMS: ${problems}`);
process.exit(problems ? 1 : 0);
