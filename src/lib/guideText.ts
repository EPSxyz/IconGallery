import { isValidElement, type ReactNode } from "react";
import { wordsOf } from "@/lib/guideSearch";
import type { Guide, GuideSummary } from "@/lib/resources";

// The plain text of a guide, read from the same components that draw it, so search never falls behind.
function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join(" ");
  if (!isValidElement<{ children?: ReactNode }>(node)) return "";
  const { type, props } = node;
  if (typeof type === "function") {
    try {
      return textOf((type as (p: object) => ReactNode)(props));
    } catch {
      // a component that only runs in the browser can't be read here, but the text inside it can
    }
  }
  return textOf(props.children);
}

export function summarize({ slug, title, description, topic, updated, searchTerms = [], Body }: Guide): GuideSummary {
  const words = [...new Set(wordsOf(textOf(Body())))].join(" ");
  return { slug, title, description, topic, updated, terms: searchTerms.join(" "), words };
}
