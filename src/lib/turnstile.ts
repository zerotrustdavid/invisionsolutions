/**
 * Cloudflare Turnstile on the forms: a check that the sender is not a bot.
 *
 * Off unless TURNSTILE_SITE_KEY is set when the site is built. next.config.ts
 * compiles that one value into the pages, the enquiry route, the CSP and the
 * legal pages together, so they always agree: the widget is shown, the route
 * demands its token, the CSP allows Cloudflare's script and frame, and /privacy
 * and /cookies describe it, or none of those happen. Changing the key therefore
 * needs a redeploy, like any build-time value.
 *
 * The site key is public: it is in every page that shows the widget. The secret
 * key is not. It is read at run time from TURNSTILE_SECRET_KEY, server-only, by
 * the enquiry route alone. With the site key set and the secret missing, the
 * route refuses every submission and says why in the logs. It never lets one
 * through unchecked and never pretends a message was sent.
 *
 * Plain TypeScript with no imports, so scripts/test-enquiry.mjs can load it
 * directly in Node.
 */

export const TURNSTILE_SITE_KEY: string = process.env.TURNSTILE_SITE_KEY ?? "";
export const TURNSTILE_ON = TURNSTILE_SITE_KEY !== "";

/** Where the browser loads the widget from. The CSP allows this origin only when TURNSTILE_ON. */
export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";
export const TURNSTILE_SCRIPT = `${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit`;
const SITEVERIFY = `${TURNSTILE_ORIGIN}/turnstile/v0/siteverify`;

/** Cloudflare's documented maximum token length. */
const MAX_TOKEN = 2048;

/**
 *   pass   Cloudflare confirmed the token.
 *   fail   no token, or Cloudflare rejected it (forged, expired, already used).
 *          The visitor can try again.
 *   error  Cloudflare could not be asked, or answered with its own fault, or
 *          rejected the secret. Nothing was sent; the site owner must look.
 */
export type Verdict = "pass" | "fail" | "error";

/** Error codes that mean the site's own configuration or Cloudflare is at fault, not the visitor. */
const OUR_FAULT = new Set(["missing-input-secret", "invalid-input-secret", "internal-error"]);

export async function verifyTurnstile(
  token: unknown,
  secret: string,
  remoteip: string | undefined,
  fetchImpl: typeof fetch = fetch,
): Promise<{ verdict: Verdict; codes: string[] }> {
  if (typeof token !== "string" || token === "" || token.length > MAX_TOKEN) {
    return { verdict: "fail", codes: ["missing-or-malformed-token"] };
  }

  let response: Response;
  try {
    response = await fetchImpl(SITEVERIFY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(remoteip ? { secret, response: token, remoteip } : { secret, response: token }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return { verdict: "error", codes: ["unreachable"] };
  }

  let result: { success?: unknown; "error-codes"?: unknown } = {};
  try {
    result = await response.json();
  } catch {
    return { verdict: "error", codes: [`http-${response.status}-not-json`] };
  }

  const codes = Array.isArray(result["error-codes"])
    ? result["error-codes"].filter((c): c is string => typeof c === "string")
    : [];

  if (response.ok && result.success === true) return { verdict: "pass", codes };
  if (!response.ok || codes.some((c) => OUR_FAULT.has(c))) {
    return { verdict: "error", codes: codes.length ? codes : [`http-${response.status}`] };
  }
  return { verdict: "fail", codes };
}
