/**
 * Every address the site publishes, and the one it delivers form mail to.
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
 * Where form submissions are delivered unless ENQUIRY_TO overrides it.
 *
 * Deliberately not the published address. Form delivery is the lead path, and
 * this is the mailbox it was proven to reach end to end on the live site, so
 * changing what the site publishes does not move where leads land. Change this
 * only after a live submission has been seen arriving at the new address.
 *
 * Before this the forms posted from the browser to a third-party form service
 * using a public key, with the recipient set in that service's dashboard. The
 * code could not see that setting, and on 27 November 2026 a form reported
 * "sent" while nothing arrived. The forms now post to /api/enquiry; see
 * src/app/api/enquiry/route.ts, the one place the mail environment is read.
 */
export const FORM_DELIVERY_ADDRESS = "david@invisionsolutions.co.uk";
