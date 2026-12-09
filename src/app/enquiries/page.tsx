import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { Section, PageHead, EmailLink } from "@/components/ui";
import { BILLING_ADDRESS, INFO_ADDRESS } from "@/lib/mailboxes";
import { EnquiryForm, type Field } from "@/components/enquiry-form";

export const metadata: Metadata = pageMetadata({
  title: "Enquiries",
  description:
    "Send a general enquiry to Invision Solutions. Every message reaches me, David Levi, directly.",
  path: "/enquiries",
});

const FIELDS: Field[] = [
  { name: "name", label: "Name", required: true },
  { name: "email", label: "Email", type: "email", required: true },
  { name: "company", label: "Company" },
  { name: "message", label: "Message", type: "textarea", required: true, full: true },
];

export default function EnquiriesPage() {
  return (
    <>
      <PageHead
        title="Send an enquiry."
        lede="Pricing, contracts, support on live work, an introduction or a general question: it comes to me directly."
      >
        <p className="t-small mt-8">
          <EmailLink address={INFO_ADDRESS} />
        </p>
        <p className="t-small mt-3">
          For an invoice or a payment, email{" "}
          <a href={`mailto:${BILLING_ADDRESS}`} className="link">
            {BILLING_ADDRESS}
          </a>
          .
        </p>
      </PageHead>

      <Section label="Send a message">
        <div className="max-w-[40rem]">
          <EnquiryForm
            kind="enquiry"
            fields={FIELDS}
            submitLabel="Send enquiry"
            successBody="Thanks. Your message is on its way to me."
          />
        </div>
      </Section>
    </>
  );
}
