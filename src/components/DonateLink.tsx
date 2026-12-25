"use client";

import type { ComponentProps, MouseEvent } from "react";

type Props = Omit<ComponentProps<"a">, "href" | "target" | "rel" | "onAuxClick"> & {
  href: string;
  charityId: number;
  iconId?: number; // whose card or profile the button is on, if anyone's
};

// Every Donate button. Opens the charity's page in a new tab and adds one to the button's count.
// Sends only which button it was; no cookie or visitor ID.
export default function DonateLink({ charityId, iconId, onClick, children, ...rest }: Props) {
  function count() {
    try {
      navigator.sendBeacon("/api/donate-link", JSON.stringify({ charity: charityId, icon: iconId }));
    } catch {
      // the count is a nicety; the link must work regardless
    }
  }
  return (
    <a
      {...rest}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e: MouseEvent<HTMLAnchorElement>) => { count(); onClick?.(e); }}
      onAuxClick={(e) => { if (e.button === 1) count(); }} // a middle click opens the link too
    >
      {children}
    </a>
  );
}
