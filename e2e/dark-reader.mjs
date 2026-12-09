// The site under the Dark Reader browser extension.
//
// The site is light only, but a visitor can still darken it with an extension.
// Dark Reader once left the logo's letters at 1.09:1 and 1.68:1 against its dark
// page, and the solid ink buttons at 1.09:1, so both all but vanished. The fixes
// (logo shapes filled with currentColor, buttons edged with a border) are what
// this guards.
//
// Dark Reader's own engine, from the npm package of the same version as the
// extension, is injected into each page with its default theme. Then:
//   - Dark Reader is confirmed to be running (the page background turns dark),
//     so a pass cannot come from the engine silently not starting;
//   - each part of the logo, in the header and the footer, must stand at 3:1 or
//     more against what is behind it (WCAG 1.4.11, non-text contrast);
//   - each solid ink button must keep a visible edge (its fill or its border at
//     3:1 or more against the page) and a label at 4.5:1 or more against its fill.
// usage: node e2e/dark-reader.mjs <baseUrl>
import { createRequire } from "node:module";
import { baseUrl, launch, tally, contrast, luminance } from "./lib.mjs";

const require = createRequire(import.meta.url);
const DARK_READER = require.resolve("darkreader/darkreader.js");
const base = baseUrl();
const { ok, finish } = tally();
const b = await launch();

async function darkened(path) {
  const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.addScriptTag({ path: DARK_READER });
  await page.evaluate(() => {
    window.DarkReader.setFetchMethod(window.fetch);
    window.DarkReader.enable({ brightness: 100, contrast: 100, sepia: 0 });
  });
  await page.waitForTimeout(2000);
  return page;
}

// In the page: resolve any CSS colour to [r, g, b], and find the first opaque
// background behind an element.
const HELPERS = `
  window.__rgb = (col) => {
    const c = (window.__ctx ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true }));
    c.clearRect(0, 0, 1, 1); c.fillStyle = "#000"; c.fillRect(0, 0, 1, 1);
    c.fillStyle = col; c.fillRect(0, 0, 1, 1);
    const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]];
  };
  window.__bgOf = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e).backgroundColor;
      if (s !== "rgba(0, 0, 0, 0)" && s !== "transparent") return s;
    }
    return getComputedStyle(document.documentElement).backgroundColor;
  };
`;

// ---- The logo, header and footer -------------------------------------------
console.log("logo");
{
  const page = await darkened("/");
  await page.addScriptTag({ content: HELPERS });
  const r = await page.evaluate(() => ({
    pageBg: window.__rgb(window.__bgOf(document.body)),
    // The logo (src/components/logo.tsx) is the visible SVG of two paths, the
    // letters, and one circle, the dot. The menu icon has three paths and no circle.
    lockups: [...document.querySelectorAll("header svg, footer svg")]
      .filter((svg) => svg.querySelectorAll(":scope > path").length === 2)
      .filter((svg) => svg.querySelectorAll(":scope > circle").length === 1)
      .filter((svg) => svg.getBoundingClientRect().width > 0)
      .map((svg) => ({
        where: svg.closest("header") ? "header" : "footer",
        bg: window.__rgb(window.__bgOf(svg)),
        fills: [...svg.querySelectorAll("path, circle")].map((s) => window.__rgb(getComputedStyle(s).fill)),
      })),
  }));
  ok(luminance(r.pageBg) < 0.1, `Dark Reader is running: the page background is dark (${r.pageBg.join(",")})`);
  ok(
    r.lockups.length === 2 && r.lockups.some((l) => l.where === "header") && r.lockups.some((l) => l.where === "footer"),
    `the logo is found once in the header and once in the footer (${r.lockups.length} found)`,
  );
  ok(r.lockups.every((l) => l.fills.length === 3), "each logo has its three parts");
  const PARTS = ["invision", "solutions", "the dot"];
  for (const l of r.lockups) {
    l.fills.forEach((fill, i) => {
      const ratio = contrast(fill, l.bg);
      ok(ratio >= 3, `${l.where}: ${PARTS[i]} at ${ratio}:1 against its background`);
    });
  }
  await page.close();
}

// ---- Solid ink buttons ------------------------------------------------------
for (const path of ["/", "/enquiries", "/payreckon", "/contact", "/testimonials"]) {
  console.log(`\n${path}`);
  const page = await darkened(path);
  await page.addScriptTag({ content: HELPERS });
  const buttons = await page.evaluate(() =>
    [...document.querySelectorAll('main a[class*="bg-ink"], main button[class*="bg-ink"]')]
      .filter((e) => e.offsetWidth)
      .map((e) => {
        const s = getComputedStyle(e);
        return {
          text: e.textContent.trim().slice(0, 32),
          fill: window.__rgb(s.backgroundColor),
          label: window.__rgb(s.color),
          border: parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== "none" ? window.__rgb(s.borderTopColor) : null,
          page: window.__rgb(window.__bgOf(e.parentElement)),
        };
      }),
  );
  ok(buttons.length > 0, `solid ink buttons found (${buttons.length})`);
  for (const x of buttons) {
    const fillEdge = contrast(x.fill, x.page);
    const borderEdge = x.border ? contrast(x.border, x.page) : 0;
    const edge = Math.max(fillEdge, borderEdge);
    ok(edge >= 3, `"${x.text}": edge at ${edge}:1 against the page (fill ${fillEdge}, border ${x.border ? borderEdge : "none"})`);
    const label = contrast(x.label, x.fill);
    ok(label >= 4.5, `"${x.text}": label at ${label}:1 against the fill`);
  }
  await page.close();
}

await b.close();
finish("the logo and buttons stay visible under Dark Reader");
