// Shared by the browser checks. Each check is run as
//   node e2e/<check>.mjs <baseUrl>
// against a production build (`next build` then `next start`), never `next dev`.
import { chromium } from "playwright";

export function baseUrl() {
  const url = process.argv[2];
  if (!url) {
    console.error("usage: node e2e/<check>.mjs <baseUrl>");
    process.exit(2);
  }
  return url.replace(/\/$/, "");
}

// CI uses the Chrome already on the runner (E2E_CHROME_CHANNEL=chrome), so no
// browser is downloaded there. Locally, Playwright's own Chromium is used.
export function launch() {
  const channel = process.env.E2E_CHROME_CHANNEL;
  // E2E_CHROME_PATH: a Chromium already on the machine, when Playwright's own build
  // for this version is not installed (as in some sandboxes).
  const executablePath = process.env.E2E_CHROME_PATH;
  return chromium.launch(channel ? { channel } : executablePath ? { executablePath } : {});
}

// Every check reports each assertion as pass or FAIL and exits 1 if any failed.
export function tally() {
  let failed = 0;
  return {
    ok(condition, message) {
      if (!condition) failed++;
      console.log(`  ${condition ? "pass" : "FAIL"}  ${message}`);
    },
    finish(passMessage) {
      console.log(failed ? `\n${failed} CHECK(S) FAILED` : `\n${passMessage}`);
      process.exit(failed ? 1 : 0);
    },
  };
}

// Every page on the site. Add a route here when a page is added.
export const PAGES = [
  "/", "/services", "/approach", "/case-studies", "/payreckon", "/testimonials",
  "/enquiries", "/contact", "/privacy", "/terms", "/cookies", "/accessibility",
];

// The only addresses the site publishes (src/lib/mailboxes.ts).
const DOMAIN = "invisionsolutions.co.uk";
export const PUBLISHED = Object.fromEntries(
  ["contact", "info", "admin", "billing"].map((box) => [box, `${box}@${DOMAIN}`]),
);

// WCAG relative luminance and contrast ratio, from [r, g, b].
const channel = (c) => {
  c /= 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return +((hi + 0.05) / (lo + 0.05)).toFixed(2);
};
export { luminance };
