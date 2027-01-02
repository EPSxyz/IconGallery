// Charities the IRS classifies as churches, by US tax ID: foundation code 10, "Church 170(b)(1)(A)(i)",
// in its Exempt Organizations Business Master File. A filing code of 06 or 13 alone is not enough.
// `ff.py exempt EIN` shows the code. Checked for every listed charity against the December 2026 file.
// `label` and `ownReturn` come from the charity's own Form 990 (Schedule A, Part I, and the explanations).

type ChurchStatus = { label: string; ownReturn: string };

const CHURCHES: Record<string, ChurchStatus> = {
  // Young Life
  "840385934": {
    label: "Classified as a church",
    ownReturn: "Its Form 990 for the year ended September 2025 says it is a church and files the form voluntarily.",
  },
  // Samaritan's Purse
  "581437002": {
    label: "Classified as an association of churches",
    ownReturn: "Its 2025 Form 990 says it is classified as an association of churches. On that form it bases its public charity status on public support (section 170(b)(1)(A)(vi)) instead.",
  },
  // SSM Health Cardinal Glennon Children's Foundation
  "431754347": {
    label: "Listed as a church in IRS records",
    ownReturn: "Its 2025 Form 990 doesn't call it a church. There it bases its public charity status on public support (section 170(b)(1)(A)(vi)).",
  },
};

export const churchStatus = (c: { ein?: string | null }): ChurchStatus | null => (c.ein && CHURCHES[c.ein]) || null;
