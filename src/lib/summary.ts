// Page titles, descriptions and opening sentences for profiles and charity pages, worded the way
// fans search. They are built from the listed facts only: "Foundation" needs a foundation the
// person founded, and "How to Donate" needs a donation link.

import { listNames, safeUrl } from "@/lib/format";
import type { Charity, CharityEntry, Icon } from "@/lib/icons";

type Summary = { title: string; description: string; opening: string };

const NAMED = 3;
const TITLE_ROOM = 60; // search results cut off longer titles

function shortList(names: string[], more = ""): string {
  if (names.length <= NAMED + 1) return listNames(names);
  return `${names.slice(0, NAMED).join(", ")} and ${names.length - NAMED} more${more}`;
}

// Leaves a single full stop after names such as "Friends, Inc."
const sentence = (text: string) => (text.endsWith(".") ? text : `${text}.`);

// "the Cam Newton Foundation", but "Kershaw's Challenge" and "Feeding America"
function withThe(name: string): string {
  if (/^(the|da) /i.test(name)) return name;
  return /\b(Foundation|Fund|Association|Society)( (for|of) .+)?( \(.+\))?$/.test(name) && !/['’]s |: /.test(name) ? `the ${name}` : name;
}
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

// A sponsored program is the person's own organization too, run under another nonprofit.
const isOwn = (c: Pick<Charity, "relationship_type">) =>
  c.relationship_type === "Founder" || c.relationship_type === "Fiscally sponsored program";

export function profileSummary(icon: Pick<Icon, "name" | "charities">): Summary {
  const { name, charities } = icon;
  const own = charities.filter(isOwn);
  const ambassador = charities.filter((c) => c.relationship_type === "Ambassador");
  const supported = charities.filter((c) => !isOwn(c) && c.relationship_type !== "Ambassador");
  const names = (list: Charity[]) => shortList(list.map((c) => withThe(c.name)));

  const roles = [
    own.length > 0 && `founded ${names(own)}`,
    ambassador.length > 0 && `is an ambassador for ${names(ambassador)}`,
    supported.length > 0 && `has supported ${names(supported)}`,
  ].filter((r) => r !== false);
  const facts = sentence(`${name} ${listNames(roles)}`);

  const giving = charities.filter((c) => safeUrl(c.donation_url));
  const foundation = own.some((c) => /foundation/i.test(c.name) || /^the foundation\b/i.test(c.description ?? ""));
  const noun = foundation
    ? charities.length > 1 ? "Foundation and Charities" : "Foundation"
    : charities.length > 1 ? "Charities" : "Charity";

  return {
    title: giving.length > 0 ? `${name}'s ${noun}: How to Donate` : `${name}'s ${noun} and Causes`,
    description: `${facts} See the work behind it${giving.length > 0 ? " and where fans can donate" : " and how you can help the same cause"}.`,
    opening:
      giving.length === 0 ? facts
      : giving.length === charities.length ? `${facts} Fans can donate using the ${giving.length === 1 ? "link" : "links"} below.`
      : `${facts} Fans can donate to ${sentence(names(giving))}`,
  };
}

// "Cal Ripken Jr." becomes "Ripken"
const lastName = (name: string) => name.replace(/,? (Jr\.?|Sr\.?|I{2,3}|IV)$/, "").split(" ").pop()!;

export function charitySummary({ charity, supporters }: CharityEntry): Summary {
  const own = supporters.filter(isOwn).map((s) => s.icon.name);
  const others = supporters.filter((s) => !isOwn(s)).map((s) => s.icon.name);
  const athletes = supporters.every((s) => s.icon.category === "Athlete");
  const donate = safeUrl(charity.donation_url);

  const the = withThe(charity.name);
  let facts = "";
  if (own.length > 0) facts = `${capital(the)} was founded by ${sentence(shortList(own))}`;
  if (others.length > 0) {
    const backers = shortList(others, athletes ? " athletes" : " sports figures");
    facts += own.length > 0
      ? ` It has also been supported by ${sentence(backers)}`
      : `${backers} ${others.length === 1 ? "has" : "have"} supported ${sentence(the)}`;
  }

  const who = athletes ? "Athletes" : "Sports Figures";
  const supportedBy = `${charity.name}: Supported by ${others[0]}`;
  const title =
    own.length > 0
      ? own.some((n) => charity.name.includes(lastName(n)))
        ? `${charity.name}: ${donate ? "How to Donate" : "What It Does"}`
        : `${charity.name}: ${own[0]}'s Charity`
      : others.length === 1
        ? supportedBy.length <= TITLE_ROOM ? supportedBy : `${charity.name}: Who Supports It`
        : `${who} Who Support ${the}`;

  return {
    title,
    description: `${facts} See what it does${donate ? " and where to donate" : ""}.`,
    opening: donate ? `${facts} Fans can donate using the link below.` : facts,
  };
}
