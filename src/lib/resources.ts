// What every guide in the resource library has, and the topics they are sorted under.

export const TOPICS = ["How Charities Work", "Giving and Taxes", "For Athletes"] as const;

export type Guide = {
  slug: string; // the end of its address. Don't change it once published
  title: string;
  description: string;
  topic: (typeof TOPICS)[number];
  updated: string; // YYYY-MM-DD, the last time its facts were checked
  searchTerms?: string[]; // words people may search for that the guide itself doesn't use
  Body: () => React.ReactNode;
};

// What the library's list needs. `words` is every different word in the guide, for search.
export type GuideSummary = Pick<Guide, "slug" | "title" | "description" | "topic" | "updated"> & { terms: string; words: string };

export const guidePath = ({ slug }: Pick<Guide, "slug">) => `/resources/${slug}`;

// "2027-01-01" as "January 2027"
export const guideMonth = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
