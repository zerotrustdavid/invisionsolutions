# Invision Solutions website

Marketing site for Invision Solutions Ltd. Next.js App Router, TypeScript,
Tailwind, deployed on Vercel at invisionsolutions.co.uk.

## Read the operational notes first

Operational and security records for this site live in a separate **private**
repository: `zerotrustdavid/invision-security-notes`.

**Read them before starting or resuming work here**, not afterwards to check a
claim. They carry the current state of the mail configuration, which
controls are and are not in force, the working protocol, and a list of the
things that have already gone wrong on this project. That repository's own
`CLAUDE.md` states the protocol in full.

Any report or note produced while working on this site belongs in that
repository, not this one.

**This repository is public.** Nothing about which security controls are or are
not in force goes in here.

## Three things that will break the live site

**A `NEXT_PUBLIC_` change needs a redeploy.** These values are compiled into the
bundle at build time, so changing one in Vercel and reloading shows the old
value, and looks like the change did not save.

**Forms must never report a success they did not achieve.** The form shows
success only when `/api/enquiry` answers `{ "ok": true }`, and the route answers
that only after Resend has returned an id. A form that said "sent" while nothing
arrived is the failure this project has already had, so do not weaken either end
of that, and do not treat a bare HTTP 200 as success.

Once a change to the forms or their mail is live, send one test submission from
each of `/contact`, `/enquiries` and `/testimonials` and see each arrive; the
`Forms change` check flags such pull requests. Changes made outside this
repository count too: the mail variables in Vercel, Resend, and DNS.

**A Vercel Redeploy of an older deployment takes the live domain.** It rebuilds
that deployment's old commit and promotes it, however far behind `main` it is.
This has put stale code live twice. To put a build live, promote the deployment
of the commit you want. `/version.json` reports the commit the live site was
built from, and the `Live commit` workflow fails when it is not the tip of
`main`; a red run there means production has gone backwards.

**`security.txt` expires if production goes too long without a deploy.** Its
`Expires` is set at build time, 300 days ahead. The same workflow fails when
fewer than 90 days remain. The fix is a fresh production build of the tip of
`main` (Redeploy on the current production deployment, once `Live commit` shows
it is the tip), which refreshes the date.

## Load-bearing configuration

`src/app/api/enquiry/route.ts` is the one place the mail environment is read
(`RESEND_API_KEY`, `ENQUIRY_FROM`, `ENQUIRY_TO`), all server-only. Never give
any of them a `NEXT_PUBLIC_` prefix: that would compile the value into the
bundle. Do not reintroduce a `?? FALLBACK` chain of keys: that pattern let a
broken key hide behind a working one and is how `/contact` failed in August.

The CSP `connect-src` is `'self'` because the forms post to the site's own
route. Adding an origin widens where injected script could send data.

**Turnstile is switched on by one build-time value.** `TURNSTILE_SITE_KEY`
(public) is compiled into the forms, the enquiry route, the CSP and the legal
pages together, so they cannot disagree. `TURNSTILE_SECRET_KEY` is server-only
and read at run time. Set the secret first, then the site key, then redeploy:
with the site key on and the secret missing, every form submission is refused
(honestly, with a logged reason). Leave the widget's pre-clearance cookie off;
`/cookies` says it is not used. Removing the site key and redeploying turns it
all off again.

`npm run test:enquiry` tests the rules that decide what may reach the inbox.
Run it after touching `src/lib/enquiry.ts`.

`e2e/` holds the browser checks (logo, Dark Reader, form behaviour, audit), run
on every pull request against a production build. When a page or a published
address is added, add it to `e2e/lib.mjs` too. See `e2e/README.md`.

## Addresses, company details and legal pages

Every email address the site shows comes from `src/lib/mailboxes.ts`, each with
one job. Each form delivers to the address its own page shows (`FORM_RECIPIENTS`):
`/contact` and `/testimonials` to `contact@`, `/enquiries` to `info@`. Do not point
a form anywhere new until a live submission from it has been seen arriving there.

The company's statutory details (name, number, where registered, registered
office) come from `src/lib/company.ts`. UK law requires them on the site. The
registered office there must match Companies House exactly; change it only after
the change is filed.

`/privacy`, `/terms`, `/cookies` and `/accessibility` make statements of fact
about the site: no cookies of its own, what the visit statistics do, no
third-party embeds, who processes form data. Adding a script, an embed, a cookie, a font host or a new
processor makes them false. Update them in the same change, and say so in the PR.

Vercel Web Analytics runs only in a production build on Vercel: `ANALYTICS_ON`
is compiled in from `VERCEL_ENV` (`src/lib/analytics.ts`), and the legal pages
switch their wording on the same value. `src/components/site-analytics.tsx` skips
it for Global Privacy Control and Do Not Track and strips query strings. The
legal pages say it sets no cookie and writes nothing to the device, which holds
only while the site never calls the script's `identify`, `group` or
`enableCookie`. Its script does nothing in an automated browser, so the CI checks
cannot see it.

## Design

`DESIGN.md` records the design system and the reasons for it. Read it before
changing how the site looks. Three things in it are easy to break:

- **The site is light only.** No dark theme, and no `prefers-color-scheme: dark`
  rule in `globals.css`. The owner has said they do not want it dark.
  `npm run check:contrast` fails if one appears.
- **The brand colours exist twice**: as plain values in `src/lib/brand.ts` and as
  tokens in `globals.css`. They must match; `npm run check:contrast` fails if
  they drift apart.
- **The logo is outlined paths in `src/lib/wordmark.ts`**, generated from Newsreader.
  Regenerate it rather than editing the numbers, and do not turn it back into live
  text with an overlaid dot, which can drift off the letter.

Do not edit case study figures, outcomes or sector labels as part of a design
change. They are published claims, not design material.

## Conventions

- No `Co-Authored-By` trailer and no "Generated with Claude Code" anywhere in this repository, including pull request bodies. The server appends that footer to a PR body when it is created and again whenever it is edited through the API, so an edit does not remove it: write the body once, and the owner deletes the footer by hand.
- British English. No em dashes. No invented clients, testimonials or figures.
