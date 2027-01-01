// The guides on /resources, newest first. Each one's text is its own page under src/app/(site)/resources.

export type Article = { path: string; title: string; description: string; updated: string };

export const CHARITY_TYPES: Article = {
  path: "/resources/public-charity-or-private-foundation",
  title: "Public Charity, Private Foundation or Fiscal Sponsor?",
  description:
    "What the three terms mean, how each one may deal with the athlete behind it, and what to know before you give.",
  updated: "2027-01-01",
};

export const ARTICLES: Article[] = [CHARITY_TYPES];
