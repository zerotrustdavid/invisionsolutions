/**
 * The company's statutory details, as UK company law requires them to appear on
 * the website: the registered name, the part of the UK it is registered in, the
 * registered number and the registered office address.
 *
 * Every page that states these reads them from here, so they cannot disagree
 * with one another. The registered office must match the Companies House
 * register exactly: change it here only after the change has been filed there.
 */
export const COMPANY = {
  legalName: "Invision Solutions Ltd",
  tradingName: "Invision Solutions",
  number: "16056944",
  registeredIn: "England and Wales",
  registeredOffice: ["The Filaments", "Gore Street", "Salford", "M3 5FP", "England"],
  postalAddress: {
    streetAddress: "The Filaments, Gore Street",
    addressLocality: "Salford",
    postalCode: "M3 5FP",
    addressCountry: "GB",
  },
} as const;

/** The registered office on one line, for sentences. */
export const REGISTERED_OFFICE_LINE = COMPANY.registeredOffice.join(", ");
