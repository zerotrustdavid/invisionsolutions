import type { FormKind } from "./enquiry";

/**
 * Every address the site publishes, and where each form delivers its mail.
 *
 * Each published address has one job, so a visitor is never left guessing which
 * to use, and each was checked to receive mail before it went on the site.
 * Use the constant, never a literal: every address on the site comes from here.
 *
 *   contact@  new work: the contact, enquiry and testimonial pages, the footer
 *   info@     general questions about the company
 *   admin@    legal, privacy, data rights, complaints, accessibility, security
 *   billing@  invoices, payments and refunds
 */
export const PUBLIC_CONTACT_ADDRESS = "contact@invisionsolutions.co.uk";
export const INFO_ADDRESS = "info@invisionsolutions.co.uk";
export const ADMIN_ADDRESS = "admin@invisionsolutions.co.uk";
export const BILLING_ADDRESS = "billing@invisionsolutions.co.uk";

/**
 * Where each form's submissions are delivered, unless ENQUIRY_TO overrides all
 * three: the address the form's own page shows, so mail arrives where the
 * visitor was told it would.
 *
 *   /contact       contact@
 *   /enquiries     info@
 *   /testimonials  contact@
 *
 * Until 9 December 2026 all three went to one unpublished mailbox, because it
 * was the only one proven to receive form mail. contact@ and info@ were then
 * proven to receive mail, and the owner chose this routing. Change a form's
 * address only after a live submission from that form is seen arriving at the
 * new one.
 *
 * Before any of this the forms posted from the browser to a third-party form
 * service using a public key, with the recipient set in that service's
 * dashboard. The code could not see that setting, and on 27 November 2026 a form
 * reported "sent" while nothing arrived. The forms now post to /api/enquiry; see
 * src/app/api/enquiry/route.ts, the one place the mail environment is read.
 */
export const FORM_RECIPIENTS = {
  contact: PUBLIC_CONTACT_ADDRESS,
  enquiry: INFO_ADDRESS,
  testimonial: PUBLIC_CONTACT_ADDRESS,
} as const satisfies Record<FormKind, string>;
