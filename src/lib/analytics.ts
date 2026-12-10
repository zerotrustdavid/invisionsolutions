/**
 * Vercel Web Analytics. On only in a production build on Vercel: next.config.ts
 * compiles ANALYTICS_ON in from VERCEL_ENV, so the script tag and the wording in
 * /privacy and /cookies always come from the same build.
 */
export const ANALYTICS_ON = process.env.ANALYTICS_ON === "1";
