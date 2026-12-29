// Links to a charity's page on Charity Navigator, which are addressed by US tax ID.

// Listed charities with no page there, found by db/tools/check_charity_navigator.py.
const NO_PAGE = new Set([
  "260654697", // Dustin Johnson Foundation
  "275173981", // Cam Newton Foundation
  "475626803", // Wins for Warriors Foundation
  "582359589", // Dikembe Mutombo Foundation
  "591452787", // Wolfson Children's Hospital
  "841758885", // More Than 4 Athletics
  "842954542", // Buddy Hield Foundation
  "843444028", // OBJ Foundation
]);

export function charityNavigatorUrl(ein: string | null | undefined): string | null {
  if (!ein || !/^\d{9}$/.test(ein) || NO_PAGE.has(ein)) return null;
  return `https://www.charitynavigator.org/ein/${ein}`;
}
