// Facts the Terms of Use and Privacy Policy depend on, kept in one place.
// Anything still null shows on the page as a highlighted "to be confirmed" note,
// so fill these in before the pages go live.
export const LEGAL: {
  operator: string | null;
  state: string | null;
  contactEmail: string | null;
  updated: string;
} = {
  /** Who runs the site: a person's name or a company, e.g. "Example LLC". */
  operator: "Ethan Silverman",
  /** The US state whose law and courts apply, e.g. "Oregon". */
  state: "California",
  /** An address people can write to about corrections, privacy and legal matters. */
  contactEmail: "esilverman13@gmail.com",
  /** Change this whenever either page changes in substance. */
  updated: "December 24, 2026",
};
