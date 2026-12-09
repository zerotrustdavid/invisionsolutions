import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/metadata";
import { Section, PageHead } from "@/components/ui";
import { ADMIN_ADDRESS, BILLING_ADDRESS, INFO_ADDRESS } from "@/lib/mailboxes";
import { COMPANY, REGISTERED_OFFICE_LINE } from "@/lib/company";
import { PAYRECKON_URL } from "@/lib/payreckon";

export const metadata: Metadata = pageMetadata({
  title: "Terms",
  description:
    "The terms for using this website: who runs it, what its content is and is not, how engagements, fees and refunds work, and the law that applies.",
  path: "/terms",
});

const PROSE = "t-body max-w-[40rem]";
const HEADING = "t-h3 mt-12 first:mt-0";

function Mail({ address }: { address: string }) {
  return (
    <a href={`mailto:${address}`} className="link">
      {address}
    </a>
  );
}

export default function TermsPage() {
  return (
    <>
      <PageHead
        title="Website terms."
        lede="The terms that apply when you use this website. They are short because the site sells nothing directly: any work I do for you is agreed separately, in writing."
      />

      <Section label="Terms">
        <h2 className={HEADING}>Who runs this site</h2>
        <p className={`${PROSE} mt-4`}>
          This site is run by {COMPANY.legalName}, a private limited company
          registered in {COMPANY.registeredIn} with company number{" "}
          {COMPANY.number}. Its registered office is {REGISTERED_OFFICE_LINE}.
          It is not registered for VAT. In these terms, &ldquo;I&rdquo; means
          that company. You can reach me at <Mail address={INFO_ADDRESS} />.
        </p>

        <h2 className={HEADING}>Using the site</h2>
        <p className={`${PROSE} mt-4`}>
          By using this site you accept these terms. Please do not use it in a
          way that breaks the law, harms the site or anyone else, or tries to
          get into parts of it you are not meant to reach. If you find a
          security problem, report it to <Mail address={ADMIN_ADDRESS} />, as
          the site&rsquo;s{" "}
          <a href="/.well-known/security.txt" className="link">
            security.txt
          </a>{" "}
          also says.
        </p>

        <h2 className={HEADING}>The content is information, not advice</h2>
        <p className={`${PROSE} mt-4`}>
          What this site says about security, cloud, compliance and how I work
          is general information, written to help you decide whether to talk to
          me. It is not advice on your own systems or circumstances, which I can
          only give once I understand them, under an agreement between us. Do
          not rely on it in place of that. The case studies describe past work
          in anonymised form; they are not a promise that your results will be
          the same.
        </p>
        <p className={`${PROSE} mt-4`}>
          I try to keep the site accurate and available, but I do not promise
          that it is always complete, up to date or free of errors, or that it
          will always be online.
        </p>

        <h2 className={HEADING}>How engagements work</h2>
        <p className={`${PROSE} mt-4`}>
          Nothing on this site is an offer you can accept. Sending a form or an
          email does not create a contract. If we agree to work together, the
          scope, fees, payment terms and everything else that matters are set
          out in a written agreement or statement of work, and that document
          governs the work, not this page.
        </p>

        <h2 className={HEADING}>Fees, payments and refunds</h2>
        <p className={`${PROSE} mt-4`}>
          This site takes no payments. My fees are agreed in writing before any
          work starts and are invoiced as that agreement sets out. Any refund,
          credit or cancellation charge is handled under that agreement too.
          For an invoice, a payment or a refund, email{" "}
          <Mail address={BILLING_ADDRESS} />.
        </p>

        <h2 className={HEADING}>Copyright and the brand</h2>
        <p className={`${PROSE} mt-4`}>
          The text, design, logo and code of this site belong to{" "}
          {COMPANY.legalName}. All rights are reserved: you may read and share
          links to it, but you may not copy, adapt or reuse it, including to
          build another website, without written permission. Ask at{" "}
          <Mail address={ADMIN_ADDRESS} />. The fonts are used under their own
          open licences, and the names and logos of other companies belong to
          those companies.
        </p>

        <h2 className={HEADING}>Other websites</h2>
        <p className={`${PROSE} mt-4`}>
          Links to other sites, such as LinkedIn or GitHub, are there for
          convenience. I do not control those sites and I am not responsible for
          what they contain or how they handle your data.{" "}
          <a href={PAYRECKON_URL} className="link">
            PayReckon
          </a>{" "}
          is a separate product of mine. Its figures are estimates for planning,
          not financial advice.
        </p>

        <h2 className={HEADING}>Liability</h2>
        <p className={`${PROSE} mt-4`}>
          The site is free to use, and as far as the law allows I am not liable
          for any loss that comes from using it or relying on its content. This
          does not limit or exclude any liability that cannot lawfully be
          limited or excluded, such as liability for death or personal injury
          caused by negligence, or for fraud.
        </p>

        <h2 className={HEADING}>Your personal data</h2>
        <p className={`${PROSE} mt-4`}>
          The{" "}
          <Link href="/privacy" className="link">
            privacy notice
          </Link>{" "}
          explains what I collect and why, and the{" "}
          <Link href="/cookies" className="link">
            cookie policy
          </Link>{" "}
          explains what is stored on your device.
        </p>

        <h2 className={HEADING}>Changes and the law that applies</h2>
        <p className={`${PROSE} mt-4`}>
          I may update these terms; the version on this page, with the date
          below, is the one that applies. These terms are governed by the law of
          England and Wales, and the courts of England and Wales have
          jurisdiction over any dispute about them.
        </p>

        <p className="t-label mt-14">Last updated 8 December 2026.</p>
      </Section>
    </>
  );
}
