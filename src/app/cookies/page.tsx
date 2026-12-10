import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";
import { Section, PageHead } from "@/components/ui";
import { ADMIN_ADDRESS } from "@/lib/mailboxes";
import { TURNSTILE_ON } from "@/lib/turnstile";
import { ANALYTICS_ON } from "@/lib/analytics";

export const metadata: Metadata = pageMetadata({
  title: "Cookie policy",
  description: ANALYTICS_ON
    ? "This site sets no cookies of its own. Its visit statistics store nothing on your device. The only cookie it may involve is a security cookie set by Cloudflare."
    : "This site sets no cookies of its own and runs no analytics or tracking. The only cookie it may involve is a security cookie set by Cloudflare.",
  path: "/cookies",
});

const PROSE = "t-body max-w-[40rem]";
const HEADING = "t-h3 mt-12 first:mt-0";

export default function CookiesPage() {
  return (
    <>
      <PageHead
        title="Cookie policy."
        lede={
          ANALYTICS_ON
            ? "Short, because there is very little to say: this site sets no cookies of its own, and stores nothing on your device to recognise you."
            : "Short, because there is very little to say: this site sets no cookies of its own, and nothing on it tracks you."
        }
      />

      <Section label="Cookie policy">
        <h2 className={HEADING}>What this site does not do</h2>
        <p className={`${PROSE} mt-4`}>
          This site sets no cookies of its own, and stores nothing else on your
          device either: no local storage and no tracking pixels
          {TURNSTILE_ON && ", apart from what Cloudflare's form check keeps, below"}. It runs no
          {ANALYTICS_ON ? " advertising" : " analytics, advertising"} or social media scripts, and it embeds no
          videos, maps or other content from third parties
          {TURNSTILE_ON && ", apart from Cloudflare's form check, below"}. Its fonts and images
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
          strictly necessary to protect the site, and they are not used to
          track you or to advertise to you. Cloudflare says{" "}
          <code className="font-mono text-[0.9em]">__cf_bm</code> expires after
          30 minutes of inactivity.{" "}
          <code className="font-mono text-[0.9em]">cf_clearance</code> can last
          much longer: on a test visit in December 2026, Cloudflare set it to
          expire in 2027. Strictly necessary cookies do not need your consent, which is why this
          site does not show a cookie banner.
        </p>

        {TURNSTILE_ON && (
          <>
            <h2 className={HEADING}>The form check: Cloudflare Turnstile</h2>
            <p className={`${PROSE} mt-4`}>
              The contact, enquiries and testimonials pages load Turnstile from
              Cloudflare&rsquo;s own site, challenges.cloudflare.com, to check
              that whoever sends a form is not a bot. It usually finishes on its
              own; sometimes it asks you to tick a box. It exists only to protect
              the forms, and no other page loads it.
            </p>
            <p className={`${PROSE} mt-4`}>
              Cloudflare&rsquo;s documentation says Turnstile relies on cookies
              and local storage to keep its state. These belong to
              Cloudflare&rsquo;s site, not this one. Tested with
              Cloudflare&rsquo;s test keys, it kept one item in local storage,
              named{" "}
              <code className="font-mono text-[0.9em]">cf.turnstile.u</code>,
              and set no cookie. Like the security cookies above, it is there
              only to protect the site, not to track you or to advertise to you.
              I do not switch on its optional clearance cookie. Cloudflare
              explains what it processes in its{" "}
              <a href="https://www.cloudflare.com/turnstile-privacy-policy/" className="link">
                Turnstile Privacy Addendum
              </a>
              .
            </p>
          </>
        )}

        {ANALYTICS_ON && (
          <>
            <h2 className={HEADING}>Visit statistics: Vercel Web Analytics</h2>
            <p className={`${PROSE} mt-4`}>
              To see which pages are read, the site counts visits with Vercel
              Web Analytics. Its script is served from this site and sends each
              page view back to this site, where Vercel records it. It sets no
              cookie and writes nothing to your device. It does look in local
              storage for one item,{" "}
              <code className="font-mono text-[0.9em]">__va_attribution</code>,
              which exists only on sites that identify their visitors. This site
              does not, so the item is never created.
            </p>
            <p className={`${PROSE} mt-4`}>
              If your browser sends a Global Privacy Control or Do Not Track
              signal, the script is not loaded at all. The{" "}
              <Link href="/privacy" className="link">
                privacy notice
              </Link>{" "}
              says what each page view tells Vercel.
            </p>
          </>
        )}

        <h2 className={HEADING}>Controlling cookies</h2>
        <p className={`${PROSE} mt-4`}>
          You can block or delete cookies in your browser&rsquo;s settings. The
          site works without them, although Cloudflare may then ask you to
          confirm you are not a bot.
        </p>

        <h2 className={HEADING}>If this changes</h2>
        <p className={`${PROSE} mt-4`}>
          If I ever add something that stores information on your device and is
          not strictly necessary{ANALYTICS_ON ? "" : ", such as analytics"}, I will update this page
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

        <p className="t-label mt-14">Last updated {ANALYTICS_ON ? "10" : TURNSTILE_ON ? "9" : "8"} December 2026.</p>
      </Section>
    </>
  );
}
