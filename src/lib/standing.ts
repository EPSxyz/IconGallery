// Charities that lost their US tax-exempt status or have dissolved, by US tax ID.
// Found by the every-other-week check against the IRS's lists. Remove an entry if the IRS reinstates it.

type Standing = { is: "revoked" | "dissolved"; when: string };

const STANDING: Record<string, Standing> = {
  "275173981": { is: "revoked", when: "May 2022" }, // Cam Newton Foundation
  "475626803": { is: "revoked", when: "May 2021" }, // Wins for Warriors Foundation
  "842954542": { is: "revoked", when: "May 2024" }, // Buddy Hield Foundation
  "582359589": { is: "dissolved", when: "December 2023" }, // Dikembe Mutombo Foundation
  "841758885": { is: "dissolved", when: "2025" }, // More Than 4 Athletics
};

export function standingNotice(ein: string | null | undefined): { title: string; text: string } | null {
  const s = ein ? STANDING[ein] : undefined;
  if (!s) return null;
  return s.is === "revoked"
    ? {
        title: "No longer tax-exempt",
        text: `The IRS revoked this organization's tax-exempt status in ${s.when} because it hadn't filed its yearly returns. Gifts to it may not be tax-deductible.`,
      }
    : { title: "No longer operating", text: `This organization dissolved in ${s.when}, according to its final tax return.` };
}
