import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";
import { Section, PageHead } from "@/components/ui";
import { ADMIN_ADDRESS } from "@/lib/mailboxes";
import { COMPANY, REGISTERED_OFFICE_LINE } from "@/lib/company";
import { TURNSTILE_ON } from "@/lib/turnstile";
import { ANALYTICS_ON } from "@/lib/analytics";

export const metadata: Metadata = pageMetadata({
  title: "Privacy notice",
  description:
    "What I collect when you contact me through this site, why, who else handles it, how long I keep it, your rights, and how to complain.",
  path: "/privacy",
});

const PROSE = "t-body max-w-[40rem]";
const HEADING = "t-h3 mt-12 first:mt-0";
const LIST = "t-body mt-4 max-w-[40rem] list-disc space-y-2 pl-6";

function Admin() {
  return (
    <a href={`mailto:${ADMIN_ADDRESS}`} className="link">
      {ADMIN_ADDRESS}
    </a>
  );
}

export default function PrivacyPage() {
  return (
    <>
      <PageHead
        title="Privacy notice."
        lede="What I collect when you contact me through this site, why, who else handles it, and what your rights are."
      />

      <Section label="Privacy notice">
        <h2 className={HEADING}>Who I am</h2>
        <p className={`${PROSE} mt-4`}>
          I run {COMPANY.legalName}, registered in {COMPANY.registeredIn} with
          company number {COMPANY.number}. Its registered office is{" "}
          {REGISTERED_OFFICE_LINE}. In this notice, &ldquo;I&rdquo; means that
          company, which is the controller of the personal data described here.
          For anything about your data, email <Admin />.
        </p>

        <h2 className={HEADING}>What I collect</h2>
        <p className={`${PROSE} mt-4`}>
          Only what you choose to send me
          {ANALYTICS_ON && ", plus the visit statistics described below"}. When you use the contact, enquiries
          or testimonial form, I receive what you type into it: your name, email
          address, your company if you give it, and your message. The contact
          form also asks what kind of engagement you have in mind. The
          testimonial form asks for your role, your company, what I helped with,
          and how you are happy for your words to be published. If you email me
          directly, I receive your email and whatever it contains.
        </p>
        <p className={`${PROSE} mt-4`}>
          To stop the forms being abused, the site counts submissions from each
          network address for a few minutes. That count is held only in the
          server&rsquo;s working memory. It is not stored, and the address is
          not sent to me.
        </p>
        {ANALYTICS_ON && (
          <p className={`${PROSE} mt-4`}>
            To see which pages are read, the site counts visits with Vercel Web
            Analytics. For each page you view, Vercel receives the page&rsquo;s
            address, without anything after a question mark in it, and, if you
            followed a link from another site, the address of the page that
            link was on. Like any web request, it also carries your
            network address and browser details, from which Vercel&rsquo;s
            reports show country, device type, operating system and browser.
            Nothing is stored on your device for this. If your browser sends a
            Global Privacy Control or Do Not Track signal, the statistics script
            is not loaded at all.
          </p>
        )}

        <h2 className={HEADING}>Why I use it, and my lawful basis</h2>
        <ul className={LIST}>
          <li>
            To reply to you and to discuss possible work. This is my legitimate
            interest in running my business and answering the people who
            contact it and, where you ask me for something, a step towards a
            contract with you.
          </li>
          <li>
            To publish a testimonial, only in the way you choose in the form,
            and only after checking with you. That is your consent, and you can
            withdraw it at any time by emailing me. I will then take the
            testimonial down.
          </li>
          <li>
            To keep the records the law requires if we work together, such as
            those needed for tax. That is a legal obligation.
          </li>
          {ANALYTICS_ON && (
            <li>
              To see which pages are read, through Vercel Web Analytics
              (above). That is my legitimate interest in understanding how this
              site is used so that I can improve it.
            </li>
          )}
          {TURNSTILE_ON && (
            <li>
              To keep the forms free of automated abuse, through Cloudflare
              Turnstile (below). That is my legitimate interest in protecting
              this site and my inbox.
            </li>
          )}
        </ul>
        <p className={`${PROSE} mt-4`}>
          I do not sell personal data, I do not use it for marketing, and I do
          not add you to any mailing list. No decision about you is made by
          automated means.
        </p>

        <h2 className={HEADING}>Who else handles it</h2>
        <p className={`${PROSE} mt-4`}>
          These services process data for me, on my instructions:
        </p>
        <ul className={LIST}>
          <li>
            <strong className="font-medium text-ink">Resend</strong>, an email
            delivery service, which sends each form submission to my mailbox.
            Resend keeps a record of the emails it sends, and that record can
            include what you wrote.
          </li>
          <li>
            <strong className="font-medium text-ink">Proton</strong>, which
            hosts my email, so it holds the messages you send me.
          </li>
          <li>
            <strong className="font-medium text-ink">Vercel</strong>, which
            hosts this site and keeps the technical request logs any host keeps,
            such as the page requested and the network address it was
            requested from.
            {ANALYTICS_ON && " It also provides the visit statistics described above."}
          </li>
          <li>
            <strong className="font-medium text-ink">Cloudflare</strong>, which
            carries traffic to this site and protects it from attacks, and so
            sees the same technical details of each request.
            {TURNSTILE_ON && (
              <>
                {" "}On the three pages with a form, Cloudflare also runs
                Turnstile, a check that whoever sends the form is not a bot. It
                runs small tests in your browser and sends Cloudflare technical
                signals about the browser. Cloudflare states that Turnstile does
                not access, store or send what you type into the form. Its{" "}
                <a href="https://www.cloudflare.com/turnstile-privacy-policy/" className="link">
                Turnstile Privacy Addendum
              </a> says more.
              </>
            )}
          </li>
        </ul>
        <p className={`${PROSE} mt-4`}>
          Some of these providers are based in, or use servers in, countries
          outside the UK. Where your data leaves the UK, I rely on the transfer
          safeguards recognised by UK data protection law, such as the
          UK&rsquo;s adequacy regulations or the international data transfer
          agreement and addendum. I share personal data with anyone else only
          if the law requires it.
        </p>

        <h2 className={HEADING}>How long I keep it</h2>
        <p className={`${PROSE} mt-4`}>
          I keep an enquiry for as long as the conversation is live, and for a
          limited time afterwards in case it picks up again. An enquiry that
          leads to no work is deleted once it stops being useful for that. If we
          do work together, records I am required by law to keep, such as those
          needed for tax, are kept for the period the law requires. A published
          testimonial stays up until you ask me to remove it.
        </p>

        <h2 className={HEADING}>Cookies and tracking</h2>
        <p className={`${PROSE} mt-4`}>
          {ANALYTICS_ON
            ? "This site sets no cookies of its own and runs no advertising scripts or anything that follows you to other sites. Its visit statistics, described above, store nothing on your device."
            : "This site sets no cookies of its own and runs no analytics, advertising or tracking scripts."}{" "}
          Its fonts are served from the site
          itself, not from a third party. The{" "}
          <Link href="/cookies" className="link">
            cookie policy
          </Link>{" "}
          covers the one exception: a security cookie that Cloudflare may set.
          {TURNSTILE_ON &&
            " The pages with a form also load Cloudflare's Turnstile check, described above and in the cookie policy."}
        </p>

        <h2 className={HEADING}>Your rights</h2>
        <p className={`${PROSE} mt-4`}>
          You can ask me to show you what I hold about you, to correct it, to
          delete it, to restrict how I use it, to object to how I use it, or to
          give you a copy in a portable form. Where I rely on your consent, you
          can withdraw it at any time. To use any of these, email <Admin />. I
          will reply within one month, and I will not charge you for it.
        </p>

        <h2 className={HEADING}>Complaints</h2>
        <p className={`${PROSE} mt-4`}>
          If you are unhappy with how I have handled your data, please tell me
          first, so I can put it right. Email <Admin />, or send it through the{" "}
          <Link href="/enquiries" className="link">
            enquiries form
          </Link>
          . I will acknowledge your complaint within 30 days, look into it, and
          tell you the outcome.
        </p>
        <p className={`${PROSE} mt-4`}>
          You also have the right to complain to the Information
          Commissioner&rsquo;s Office, the UK regulator for data protection, at
          ico.org.uk.
        </p>

        <h2 className={HEADING}>Changes to this notice</h2>
        <p className={`${PROSE} mt-4`}>
          If I change how I handle personal data, I will update this notice and
          the date below.
        </p>

        <p className="t-label mt-14">Last updated {ANALYTICS_ON ? "10" : TURNSTILE_ON ? "9" : "8"} December 2026.</p>
      </Section>
    </>
  );
}
