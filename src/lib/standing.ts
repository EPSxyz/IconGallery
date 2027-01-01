// Charities that lost their US tax-exempt status, stopped filing or dissolved, by US tax ID.
// Found by the every-other-week check against the IRS's lists. They stay on the site as a record of
// the work they did. Remove an entry if the IRS reinstates it or it files again.

type Standing = {
  is: "revoked" | "unlisted" | "dissolved";
  when?: string; // when it was revoked or dissolved
  lastReturn?: number; // the year its last return on record covers
  activeUntil?: number; // only if a search found nothing later
};

const STANDING: Record<string, Standing> = {
  "275173981": { is: "revoked", when: "May 2022", lastReturn: 2018, activeUntil: 2019 }, // Cam Newton Foundation
  "475626803": { is: "revoked", when: "May 2021", lastReturn: 2017, activeUntil: 2019 }, // Wins for Warriors Foundation
  "842954542": { is: "revoked", when: "May 2024", lastReturn: 2020 }, // Buddy Hield Foundation
  "260654697": { is: "unlisted", lastReturn: 2017 }, // Dustin Johnson Foundation
  "582359589": { is: "dissolved", when: "December 2023" }, // Dikembe Mutombo Foundation
  "841758885": { is: "dissolved", when: "2025" }, // More Than 4 Athletics
};

export function standingNotice(ein: string | null | undefined): { title: string; text: string } | null {
  const s = ein ? STANDING[ein] : undefined;
  if (!s) return null;
  if (s.is === "dissolved") {
    return {
      title: "No longer operating",
      text: `This organization dissolved in ${s.when}, according to its final tax return. We keep it here as a record of its work.`,
    };
  }
  const record = s.activeUntil ? ` We found no activity after ${s.activeUntil} and keep it here as a record of its work.` : "";
  return s.is === "revoked"
    ? {
        title: s.activeUntil ? "No longer active or tax-exempt" : "No longer tax-exempt",
        text: `The IRS revoked this organization's tax-exempt status in ${s.when} because it stopped filing its yearly returns. The last one on record covers ${s.lastReturn}. Gifts to it may not be tax-deductible.${record}`,
      }
    : {
        title: "Not on the IRS's list of tax-exempt organizations",
        text: `The last tax return we found for this organization covers ${s.lastReturn}. Gifts to it may not be tax-deductible.${record}`,
      };
}
