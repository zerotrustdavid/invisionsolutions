import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { Section, PageHead } from "@/components/ui";
import { ADMIN_ADDRESS } from "@/lib/mailboxes";
import { TURNSTILE_ON } from "@/lib/turnstile";

export const metadata: Metadata = pageMetadata({
  title: "Accessibility",
  description:
    "How this site is built to be usable by everyone, how it is checked, what is known not to work, and how to tell me about a problem.",
  path: "/accessibility",
});

const PROSE = "t-body max-w-[40rem]";
const HEADING = "t-h3 mt-12 first:mt-0";
const LIST = "t-body mt-4 max-w-[40rem] list-disc space-y-2 pl-6";

export default function AccessibilityPage() {
  return (
    <>
      <PageHead
        title="Accessibility."
        lede="I want everyone to be able to use this site, whatever device they use and however they use it."
      />

      <Section label="Accessibility statement">
        <h2 className={HEADING}>What I aim for</h2>
        <p className={`${PROSE} mt-4`}>
          The site aims to meet level AA of the Web Content Accessibility
          Guidelines (WCAG) 2.2. In practice, that means you should be able to:
        </p>
        <ul className={LIST}>
          <li>use every page and every form with a keyboard alone</li>
          <li>skip straight to the main content from the top of each page</li>
          <li>use a screen reader, with every form field labelled</li>
          <li>zoom to 400% without the page scrolling sideways</li>
          <li>read every piece of text at a colour contrast that meets AA</li>
        </ul>

        <h2 className={HEADING}>How it is checked</h2>
        <p className={`${PROSE} mt-4`}>
          Every page is tested with automated accessibility checks against WCAG
          2.2 AA, and at screen widths from 320 pixels upwards. A colour check
          runs on every change and fails if any text falls below the AA contrast
          ratio. The forms are checked by keyboard, including how they report
          errors and success. Automated tools cannot find every problem, so if
          you meet one, please tell me.
        </p>

        <h2 className={HEADING}>Known limitations</h2>
        <p className={`${PROSE} mt-4`}>
          {TURNSTILE_ON
            ? "One part is not mine: the check on the forms that the sender is not a bot is Cloudflare Turnstile, which Cloudflare states meets WCAG 2.2 AA. I cannot change it, so if it stops you sending a form, email me instead. Otherwise none that I know of. This site has not been audited by a third party."
            : "None that I know of. This site has not been audited by a third party."}
        </p>

        <h2 className={HEADING}>Tell me about a problem</h2>
        <p className={`${PROSE} mt-4`}>
          If something on this site is hard to use, or you need what it says in
          another format, email{" "}
          <a href={`mailto:${ADMIN_ADDRESS}`} className="link">
            {ADMIN_ADDRESS}
          </a>
          . Say which page and what happened.
        </p>

        <p className="t-label mt-14">Last checked 9 December 2026.</p>
      </Section>
    </>
  );
}
