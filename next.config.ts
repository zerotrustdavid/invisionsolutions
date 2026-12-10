import type { NextConfig } from "next";

/**
 * Content-Security-Policy.
 *
 * `connect-src` is `'self'` only. Every form on the site (on /contact,
 * /enquiries and /testimonials) posts to this site's own /api/enquiry route, so
 * the browser contacts no other origin. Adding an origin here widens what a
 * script injected into the page could send data to; do it only for a reason
 * that can be stated.
 *
 * On `'unsafe-inline'` in `script-src`, stated plainly rather than dressed up:
 * Next's App Router emits inline bootstrap and streaming scripts. Removing
 * `'unsafe-inline'` means issuing a per-request nonce from middleware, which
 * forces every page out of static rendering. For a statically generated
 * marketing site that reflects no user input anywhere (there is no
 * `dangerouslySetInnerHTML` in this codebase, and every form value goes straight
 * to `fetch` rather than back into the DOM) that trade is not obviously worth
 * making. So the header is a real baseline, not a strict CSP, and it is not
 * described as one.
 *
 * `'unsafe-eval'` is allowed in development only, where React's refresh runtime
 * needs it. It is absent from production builds.
 */
const isDev = process.env.NODE_ENV === "development";

/**
 * Cloudflare Turnstile (src/lib/turnstile.ts) is off unless TURNSTILE_SITE_KEY
 * is set at build time. The value is compiled in through `env` below, so the
 * pages, the enquiry route and this CSP all see the same key from one build.
 * A malformed key fails the build rather than shipping a broken form.
 */
const turnstileSiteKey = (process.env.TURNSTILE_SITE_KEY ?? "").trim();
if (turnstileSiteKey && !/^[0-9A-Za-z_-]{10,100}$/.test(turnstileSiteKey)) {
  throw new Error("TURNSTILE_SITE_KEY is set but does not look like a Turnstile site key.");
}
// Cloudflare's documented CSP for the widget: its script and its iframe.
// connect-src stays 'self'; that is needed only for pre-clearance, which is not used.
const turnstile = turnstileSiteKey ? " https://challenges.cloudflare.com" : "";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${turnstile}`,
  // Tailwind and next/font both inject inline style attributes.
  "style-src 'self' 'unsafe-inline'",
  // next/font self-hosts, so no external font origin is needed.
  "font-src 'self'",
  // data: covers the build-time generated icon and Open Graph card.
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  `frame-src 'self'${turnstile}`,
  // The forms submit via fetch; this covers the no-JS native fallback.
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // frame-ancestors above is the modern control; this covers older agents.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  {
    // Deliberately no `preload`. Submission to the preload list is effectively
    // irreversible, and the header should not advertise an intent that has not
    // been decided. Adding it later is a one-word change; withdrawing it is not.
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
];

const nextConfig: NextConfig = {
  // Removes the X-Powered-By: Next.js response header.
  poweredByHeader: false,

  // Compiled into server and browser code alike. Public by design: a site key
  // is shown in every page that renders the widget. The secret is never here.
  // ANALYTICS_ON: Vercel Web Analytics runs only in a production build on Vercel
  // (VERCEL_ENV is set by Vercel at build time). Local and CI builds have none,
  // so their checks see no analytics request, and the legal pages describe it
  // exactly when it runs (src/lib/analytics.ts).
  env: {
    TURNSTILE_SITE_KEY: turnstileSiteKey,
    ANALYTICS_ON: process.env.VERCEL_ENV === "production" ? "1" : "",
  },

  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
