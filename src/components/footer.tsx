import Link from "next/link";
import { LogoLockup } from "./logo";
import { SocialLinks } from "./social-icons";
import { WIDTH, EmailLink } from "./ui";
import { COMPANY } from "@/lib/company";
import { INFO_ADDRESS } from "@/lib/mailboxes";

const SITE_LINKS = [
  { href: "/services", label: "Services" },
  { href: "/approach", label: "Approach" },
  { href: "/case-studies", label: "Case studies" },
  { href: "/testimonials", label: "Testimonials" },
  { href: "/payreckon", label: "PayReckon" },
];

const CONTACT_LINKS = [
  { href: "/contact", label: "Start a conversation" },
  { href: "/enquiries", label: "Enquiries" },
];

const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy notice" },
  { href: "/terms", label: "Terms" },
  { href: "/cookies", label: "Cookies" },
  { href: "/accessibility", label: "Accessibility" },
];

const linkClass =
  "font-sans text-[0.9375rem] text-slate transition-colors hover:text-ink";

function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-line">
      <div className={`${WIDTH} py-16`}>
        <div className="grid gap-12 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.6fr)_minmax(0,1.1fr)_minmax(0,1.1fr)] xl:gap-x-10">
          <div className="max-w-sm">
            <LogoLockup className="h-7" />
            <p className="t-small mt-5">
              Cybersecurity, DevSecOps and cloud consultancy. I am the
              principal consultant, and I do the work myself.
            </p>
            <SocialLinks className="mt-6" />
          </div>

          <nav aria-label="Site" className="flex flex-col gap-3">
            <p className="t-label">Site</p>
            {SITE_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className={linkClass}>
                {link.label}
              </Link>
            ))}
          </nav>

          <nav aria-label="Contact" className="flex flex-col gap-3">
            <p className="t-label">Contact</p>
            {CONTACT_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className={linkClass}>
                {link.label}
              </Link>
            ))}
            <EmailLink className="self-start font-sans text-[0.9375rem]" />
          </nav>

          <div className="flex flex-col gap-3">
            <p className="t-label">Company</p>
            <p className="t-small">
              {COMPANY.legalName}
              <br />
              Registered in {COMPANY.registeredIn}, company number {COMPANY.number}
            </p>
            <address className="t-small not-italic">
              <span className="block">Registered office:</span>
              {COMPANY.registeredOffice.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </address>
            <EmailLink
              address={INFO_ADDRESS}
              className="self-start font-sans text-[0.9375rem]"
            />
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="t-label">
            © {year} {COMPANY.legalName}. All rights reserved.
          </p>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-6 gap-y-2">
            {LEGAL_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className={linkClass}>
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}

export { Footer };
