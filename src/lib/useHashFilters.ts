"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

type Filters = Record<string, string | null>;

const CHANGED = "hash-filters";

function subscribe(onChange: () => void) {
  const events = ["popstate", "hashchange", CHANGED];
  events.forEach((e) => window.addEventListener(e, onChange));
  return () => events.forEach((e) => window.removeEventListener(e, onChange));
}

// Keeps a list's search and filters in the address, after the #, so a filtered view can be shared and
// is still there after visiting a page and coming back. Browsers never send that part of an address to
// the server, which keeps searches private, as the Privacy Policy says.
export function useHashFilters(): [Filters, (change: Filters) => void] {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => "");
  const [pending, setPending] = useState<Filters>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // A link to the page already showing, such as the logo, starts again with everyone listed.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest("a");
      if (!link || link.target || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (link.origin + link.pathname !== window.location.origin + window.location.pathname || link.hash) return;
      clearTimeout(timer.current);
      window.history.replaceState(null, "", window.location.pathname);
      setPending({});
      window.dispatchEvent(new Event(CHANGED));
    };
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      clearTimeout(timer.current);
    };
  }, []);

  const filters = useMemo(() => ({ ...Object.fromEntries(new URLSearchParams(hash.slice(1))), ...pending }), [hash, pending]);

  const setFilters = useCallback(
    (change: Filters) => {
      const next: Filters = { ...filters, ...change };
      setPending(next);
      // Wait for a pause in typing: Safari refuses frequent address changes.
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        const params = new URLSearchParams(Object.entries(next).filter((e): e is [string, string] => !!e[1]));
        const { pathname, search } = window.location;
        window.history.replaceState(null, "", `${pathname}${search}${params.size ? `#${params}` : ""}`);
        setPending({});
        window.dispatchEvent(new Event(CHANGED));
      }, 250);
    },
    [filters]
  );
  return [filters, setFilters];
}
