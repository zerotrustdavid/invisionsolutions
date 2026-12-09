// The header logo against the brand spec, and the light-only guarantee.
// The logo is an SVG of outlined letters, so it is checked by what it draws:
// fills, the dot's position over the first i, size, and the accessible name.
// usage: node e2e/logo.mjs <baseUrl>
import { baseUrl, launch, tally } from "./lib.mjs";
const base = baseUrl();
const { ok, finish } = tally();
const b = await launch();

// Same assertions under both OS colour preferences: the site is light only, so the
// logo and the page must not change when the system is dark.
for (const scheme of ["light", "dark"]) {
  for (const [label, width] of [["desktop", 1440], ["mobile", 390]]) {
    console.log(`\nOS colour scheme: ${scheme}, ${label}`);
    const p = await (await b.newContext({ viewport: { width, height: 900 }, colorScheme: scheme })).newPage();
    await p.goto(base + "/", { waitUntil: "networkidle" });
    const r = await p.evaluate(() => {
      const link = document.querySelector("header a[href='/']");
      const svg = link.querySelector("svg");
      const paths = [...svg.querySelectorAll("path")], dot = svg.querySelector("circle");
      const fill = (e) => getComputedStyle(e).fill;
      const rect = svg.getBoundingClientRect(), dr = dot.getBoundingClientRect();
      return {
        bodyBg: getComputedStyle(document.body).backgroundColor,
        colorScheme: getComputedStyle(document.documentElement).colorScheme,
        fills: paths.map(fill), dotFill: fill(dot),
        h: rect.height, w: rect.width,
        // the dot sits in the left tenth of the lockup, above the x-height band
        dotX: (dr.left + dr.width / 2 - rect.left) / rect.width, dotY: (dr.top + dr.height / 2 - rect.top) / rect.height,
        name: link.textContent.trim(),
        hidden: svg.getAttribute("aria-hidden"),
        textNodes: svg.querySelectorAll("text").length,
      };
    });
    ok(r.bodyBg === "rgb(246, 248, 251)", `page background is the light paper (${r.bodyBg})`);
    ok(r.colorScheme === "light", `color-scheme is light (${r.colorScheme})`);
    ok(r.fills.length === 2 && r.fills[0] === "rgb(15, 27, 45)", `"invision" is brand ink (${r.fills[0]})`);
    ok(r.fills[1] === "rgb(70, 84, 106)", `"solutions" is brand slate (${r.fills[1]})`);
    ok(r.dotFill === "rgb(47, 123, 224)", `the dot is brand blue (${r.dotFill})`);
    ok(r.textNodes === 0, "the wordmark is paths, not live text");
    ok(r.dotX > 0.01 && r.dotX < 0.05 && r.dotY < 0.3, `the dot sits over the first i (x ${r.dotX.toFixed(3)}, y ${r.dotY.toFixed(2)})`);
    ok(r.h > 15 && r.h < 30, `lockup height is in range (${r.h.toFixed(1)}px)`);
    ok(r.hidden === "true", "the image is hidden from assistive technology");
    ok(r.name === "Invision Solutions, home", `accessible name is "${r.name}"`);
  }
}
// ---- The icons must be full-bleed opaque squares. A rounded or transparent corner is
// filled with white by platforms such as LinkedIn, which showed on the live profile.
console.log("\nicons: corner pixels (must be opaque brand ink, so no platform shows white corners)");
{
  const p = await b.newPage();
  await p.goto(base + "/");
  for (const path of ["/icon", "/apple-icon", "/icon-192.png", "/icon-512.png"]) {
    const res = await p.evaluate(async (u) => {
      const bm = await createImageBitmap(await (await fetch(u)).blob());
      const c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height;
      const x = c.getContext("2d"); x.drawImage(bm, 0, 0);
      const at = (px, py) => Array.from(x.getImageData(px, py, 1, 1).data).join(",");
      return { w: bm.width, h: bm.height, c: [at(0, 0), at(bm.width - 1, 0), at(0, bm.height - 1), at(bm.width - 1, bm.height - 1)] };
    }, path);
    ok(res.w === res.h, `${path} is square (${res.w}x${res.h})`);
    ok(res.c.every((v) => v === "15,27,45,255"), `${path} corners are opaque ink (${res.c[0]})`);
  }
}

// ---- Web manifest (issue #58): Android's home-screen name and icons -------------
console.log("\nweb manifest");
{
  const p = await b.newPage();
  await p.goto(base + "/", { waitUntil: "networkidle" });
  const href = await p.evaluate(() => document.querySelector('link[rel="manifest"]')?.getAttribute("href"));
  ok(href === "/manifest.webmanifest", `the home page links the manifest (${href})`);
  const res = await p.request.get(base + "/manifest.webmanifest");
  ok(res.ok() && /application\/manifest\+json/.test(res.headers()["content-type"] ?? ""), `the manifest is served as application/manifest+json (${res.headers()["content-type"]})`);
  const m = await res.json();
  ok(m.name === "Invision Solutions" && m.start_url === "/" && m.display === "browser", `name, start URL and display ("${m.name}", ${m.start_url}, ${m.display})`);
  // Light only: both colours are the paper, as themeColor in layout.tsx.
  ok(m.theme_color?.toLowerCase() === "#f6f8fb" && m.background_color?.toLowerCase() === "#f6f8fb", `theme and background are the light paper (${m.theme_color}, ${m.background_color})`);
  for (const px of [192, 512]) {
    for (const purpose of ["any", "maskable"]) {
      ok(m.icons.some((i) => i.sizes === `${px}x${px}` && i.type === "image/png" && i.purpose === purpose && i.src === `/icon-${px}.png`), `a ${px}px ${purpose} icon is listed`);
    }
  }
  // Chromium's own reading of the manifest: no parse errors.
  const cdp = await p.context().newCDPSession(p);
  const app = await cdp.send("Page.getAppManifest");
  ok(app.errors.length === 0, `Chromium reads the manifest without errors (${app.errors.map((e) => e.message).join("; ") || "none"})`);
  // Maskable: Android keeps only a central circle of 80% diameter. Everything that
  // is not the ink tile (the letter and the dot) must sit inside it.
  for (const px of [192, 512]) {
    const r = await p.evaluate(async (u) => {
      const bm = await createImageBitmap(await (await fetch(u)).blob());
      const c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height;
      const x = c.getContext("2d"); x.drawImage(bm, 0, 0);
      const d = x.getImageData(0, 0, bm.width, bm.height).data;
      const half = bm.width / 2; let far = 0;
      for (let y = 0; y < bm.height; y++) for (let xx = 0; xx < bm.width; xx++) {
        const i = (y * bm.width + xx) * 4;
        const ink = Math.abs(d[i] - 15) + Math.abs(d[i + 1] - 27) + Math.abs(d[i + 2] - 45) < 24;
        if (!ink) far = Math.max(far, Math.hypot(xx + 0.5 - half, y + 0.5 - half) / bm.width);
      }
      return { w: bm.width, far };
    }, `/icon-${px}.png`);
    ok(r.w === px, `/icon-${px}.png is ${px}px (${r.w})`);
    ok(r.far > 0.1 && r.far <= 0.4, `/icon-${px}.png: the letter and dot sit inside the maskable safe zone (furthest at ${(r.far * 100).toFixed(1)}% of the width from the centre, limit 40%)`);
  }
  await p.close();
}

await b.close();
finish("logo matches the brand spec and the site stays light under a dark system");
