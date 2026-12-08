import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";
import { Section, PageHead } from "@/components/ui";
import { ADMIN_ADDRESS } from "@/lib/mailboxes";

export const metadata: Metadata = pageMetadata({
  title: "Cookie policy",
  description:
    "This site sets no cookies of its own and runs no analytics or tracking. The only cookie it may involve is a security cookie set by Cloudflare.",
  path: "/cookies",
});

const PROSE = "t-body max-w-[40rem]";
const HEADING = "t-h3 mt-12 first:mt-0";

export default function CookiesPage() {
  return (
    <>
      <PageHead
        title="Cookie policy."
        lede="Short, because there is very little to say: this site sets no cookies of its own, and nothing on it tracks you."
      />

      <Section label="Cookie policy">
        <h2 className={HEADING}>What this site does not do</h2>
        <p className={`${PROSE} mt-4`}>
          This site sets no cookies of its own, and stores nothing else on your
          device either: no local storage and no tracking pixels. It runs no
          analytics, advertising or social media scripts, and it embeds no
          videos, maps or other content from third parties. Its fonts and images
          come from the site itself. Sending a form stores nothing on your
          device.
        </p>

        <h2 className={HEADING}>The one exception: Cloudflare</h2>
        <p className={`${PROSE} mt-4`}>
          Traffic to this site passes through Cloudflare, which protects it from
          attacks and automated abuse. To do that, Cloudflare may set a cookie
          such as <code className="font-mono text-[0.9em]">__cf_bm</code> or{" "}
          <code className="font-mono text-[0.9em]">cf_clearance</code>, which
          helps it tell people from bots. These are security cookies: they are
          strictly necessary to protect the site, they are not used to track
          you or to advertise to you, and they are short-lived, usually lasting
          about 30 minutes. Strictly necessary cookies do not need your consent, which is why this
          site does not show a cookie banner.
        </p>

        <h2 className={HEADING}>Controlling cookies</h2>
        <p className={`${PROSE} mt-4`}>
          You can block or delete cookies in your browser&rsquo;s settings. The
          site works without them, although Cloudflare may then ask you to
          confirm you are not a bot.
        </p>

        <h2 className={HEADING}>If this changes</h2>
        <p className={`${PROSE} mt-4`}>
          If I ever add something that stores information on your device and is
          not strictly necessary, such as analytics, I will update this page
          first and ask for your consent wherever the law requires it.
        </p>

        <h2 className={HEADING}>Questions</h2>
        <p className={`${PROSE} mt-4`}>
          Email{" "}
          <a href={`mailto:${ADMIN_ADDRESS}`} className="link">
            {ADMIN_ADDRESS}
          </a>
          . The{" "}
          <Link href="/privacy" className="link">
            privacy notice
          </Link>{" "}
          covers everything else about your data.
        </p>

        <p className="t-label mt-14">Last updated 8 December 2026.</p>
      </Section>
    </>
  );
}
