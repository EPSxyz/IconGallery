"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";

// Phones and tablets open their share menu. Elsewhere the page's link is copied.
export default function ShareButton({ title }: { title: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function share() {
    const url = window.location.origin + window.location.pathname + window.location.hash;
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return; // they closed the menu
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 4000);
  }

  const Mark = state === "copied" ? Check : Share2;
  return (
    <button
      type="button"
      onClick={share}
      className="inline-flex items-center justify-center gap-2 border border-[#2c2c2c] text-[#2c2c2c] hover:bg-[#2c2c2c] hover:text-[#fdfbf7] text-[11px] tracking-widest uppercase font-sans px-5 py-2.5 rounded-sm transition-colors duration-200 cursor-pointer"
    >
      <Mark className="w-3.5 h-3.5" aria-hidden="true" />
      <span aria-live="polite">
        {state === "copied" ? "Link copied" : state === "failed" ? "Copy the address above" : "Share"}
      </span>
    </button>
  );
}
