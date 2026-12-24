"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

const BATCH = 24;
const BEFORE_ASKING = 4; // then a button, so the foot of the page can be reached
const AHEAD = "900px"; // start before the end of the list comes into view

const CHANGED = "batches";
const read = () => (window.history.state?.batches as string | undefined) ?? "";

function subscribe(onChange: () => void) {
  const events = ["popstate", CHANGED];
  events.forEach((e) => window.addEventListener(e, onChange));
  return () => events.forEach((e) => window.removeEventListener(e, onChange));
}

// Shows a long list a batch at a time as the visitor scrolls, pausing every few batches for a button.
// `view` names the current search and filters: a different one starts again from the first batch.
// The place reached is kept with the page's entry in the browser history, so Back returns to it.
export function useBatches(total: number, view: string) {
  const saved = useSyncExternalStore(subscribe, read, () => "");
  const [count, savedView] = saved ? (JSON.parse(saved) as [number, string]) : [1, view];
  const batches = savedView === view ? count : 1;
  const shown = Math.min(total, batches * BATCH);
  const more = shown < total;
  const ask = more && batches % BEFORE_ASKING === 0;

  const showMore = useCallback(() => {
    window.history.replaceState({ ...window.history.state, batches: JSON.stringify([batches + 1, view]) }, "");
    window.dispatchEvent(new Event(CHANGED));
  }, [batches, view]);

  // A reload draws the first batch before the rest, too short a page for the browser to find the place again.
  useEffect(() => {
    const y = window.history.state?.batchesY as number | undefined;
    const frame = y === undefined ? 0 : requestAnimationFrame(() => window.scrollTo(0, y));
    const onScrollEnd = () => {
      if (read()) window.history.replaceState({ ...window.history.state, batchesY: window.scrollY }, "");
    };
    window.addEventListener("scrollend", onScrollEnd);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scrollend", onScrollEnd);
    };
  }, []);

  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!more || ask || !end.current) return;
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && showMore(), { rootMargin: AHEAD });
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [more, ask, showMore]);

  return { shown, ask, showMore, end };
}
