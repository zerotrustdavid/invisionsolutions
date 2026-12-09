# Browser checks

Checks that need a real browser, run against a production build. The
`Browser checks` workflow runs them on every pull request. They have their own
`package.json` and lockfile, so the site's build never installs them.

| Check | What fails it |
| --- | --- |
| `logo.mjs` | The logo's colours, its dot off the first i, live text instead of paths, a wrong size or name, the page turning dark under a dark system setting, icons with rounded or see-through corners. |
| `dark-reader.mjs` | Under the Dark Reader extension's own engine: any part of the logo below 3:1 against its background, a solid button whose edge is below 3:1 against the page or whose label is below 4.5:1. It also fails if Dark Reader did not actually start. |
| `behave.mjs` | A form showing success for anything but `{ "ok": true }`, a failure without the right message, the fallback address or the visitor's text kept; any address on a page that the site does not publish; missing statutory details or legal links; field purposes, the privacy note, keyboard-only sending, the mobile menu, the skip link. |
| `audit.mjs` | Any axe violation (WCAG 2.2 AA and best practice), sideways scrolling at 320 to 1440px, not exactly one h1, invisible text, a 404 that is not a 404, and any cookie, device storage or request to another origin. |

When a page is added, add it to `PAGES` in `lib.mjs`. When an address is
published, add it to `PUBLISHED` there and to `src/lib/mailboxes.ts`.

## Running them

```bash
npm ci --ignore-scripts && npm run build
npm ci --ignore-scripts --prefix e2e
e2e/serve.sh 3210                 # refuses a busy port and checks the version
node e2e/audit.mjs http://localhost:3210
```

Playwright uses its own Chromium build for its version. Where that is not
installed, point `E2E_CHROME_PATH` at a Chromium already on the machine; CI uses
the runner's Chrome through `E2E_CHROME_CHANNEL=chrome`.

`serve.sh` exists because a stale server once kept answering while the new one
had failed to start, and the wrong site was tested.

## Each was shown to fail on a planted fault

On 9 December 2026, one copy of the site was built with these faults planted:
the logo's two letter colours swapped; the logo back on `fill` attributes and
the buttons without their border (the state before the Dark Reader fixes); the
forms trusting a bare HTTP 200; an unpublished address, a second h1, an image
with no alt text and an element 2000px wide on `/services`.

- `logo.mjs`: 8 failures, all the swapped colours.
- `dark-reader.mjs`: the logo letters at 1.06 to 1.71:1 and every solid button's
  edge at 1.25:1.
- `behave.mjs`: 37 failures, the two bare-200 answers on all three forms and the
  unpublished address.
- `audit.mjs`: 25 problems: the second h1, the overflow at every width, and the
  missing alt text.

None failed on another check's fault, and all four pass on the unplanted build.
