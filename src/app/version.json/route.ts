/**
 * The commit this deployment was built from, so a check outside Vercel can tell
 * whether the live site serves the tip of `main` (issue #50).
 *
 * Twice in one day the live domain was moved onto a redeploy of an older build
 * while `main` stayed correct, and nothing said so until someone looked. A
 * Vercel redeploy keeps the original commit, so this value tells the two apart.
 *
 * Statically generated: the value is fixed at build time and never reads a
 * request. `VERCEL_GIT_COMMIT_SHA` is a Vercel system variable, read on the
 * server only. The repository is public, so the commit reveals nothing that is
 * not already published. Outside Vercel it is absent and the route says `null`.
 */
export const dynamic = "force-static";

export function GET() {
  const commit = process.env.VERCEL_GIT_COMMIT_SHA ?? null;

  return Response.json(
    { commit },
    { headers: { "Cache-Control": "no-store" } },
  );
}
