// The logo's heart, wearing one sport's lines: laces, seams, stitches. The heart and its green never change.
// src/lib/logo.ts decides which sport it wears.

const HEART = "M32 56C12 43 6 32 6 22.5C6 13.5 12.5 8 20 8C25 8 29.8 10.8 32 15C34.2 10.8 39 8 44 8C51.5 8 58 13.5 58 22.5C58 32 52 43 32 56Z";

type Drawing = { lines?: string; width?: number; solid?: string; rim?: boolean };

// Drawn over the heart in a 64 x 64 box and cut off at its edge
const MARKS = {
  Football: { lines: "M18 28H46M24.5 21.5V34.5M32 21.5V34.5M39.5 21.5V34.5", width: 3.4 },
  Basketball: { lines: "M32 10V58M2 29H62M12 4Q29 27 15 52M52 4Q35 27 49 52", width: 3.4 },
  Baseball: { lines: "M17 4Q31 28 17 52M47 4Q33 28 47 52M17.2 9.9L20.8 12.5L24.4 9.9M39.6 9.9L43.2 12.5L46.8 9.9M19.5 17.6L23.1 20.2L26.7 17.6M37.3 17.6L40.9 20.2L44.5 17.6M20.4 25.2L24.0 27.8L27.6 25.2M36.4 25.2L40.0 27.8L43.6 25.2M19.9 32.9L23.5 35.5L27.1 32.9M36.9 32.9L40.5 35.5L44.1 32.9M17.9 40.6L21.5 43.2L25.1 40.6M38.9 40.6L42.5 43.2L46.1 40.6", width: 2.6, rim: true },
  Tennis: { lines: "M0 25Q29 24 33 60M29 4Q34 34 64 33", width: 3.4 },
  Soccer: { lines: "M32.0 21.5L32.0 11.0M40.1 27.4L50.1 24.1M37.0 36.9L43.2 45.4M27.0 36.9L20.8 45.4M23.9 27.4L13.9 24.1M32.0 11.0L14.6 5.6M32.0 11.0L49.4 5.6M50.1 24.1L49.8 5.9M50.1 24.1L60.6 39.0M43.2 45.4L60.5 39.5M43.2 45.4L32.2 60.0M20.8 45.4L31.8 60.0M20.8 45.4L3.5 39.5M13.9 24.1L3.4 39.0M13.9 24.1L14.2 5.9", width: 2.8, solid: "M32.0 21.5L40.1 27.4L37.0 36.9L27.0 36.9L23.9 27.4Z", rim: true },
  Hockey: { lines: "M21 16L39 43H47M43 16L25 43H17", width: 4 },
  Golf: { lines: "M29 17V45M21 45H41", width: 3.4, solid: "M29 17L45 23L29 29Z" },
  Motorsport: { solid: "M0 4h8v8h-8ZM16 4h8v8h-8ZM32 4h8v8h-8ZM48 4h8v8h-8ZM8 12h8v8h-8ZM24 12h8v8h-8ZM40 12h8v8h-8ZM56 12h8v8h-8ZM0 20h8v8h-8ZM16 20h8v8h-8ZM32 20h8v8h-8ZM48 20h8v8h-8ZM8 28h8v8h-8ZM24 28h8v8h-8ZM40 28h8v8h-8ZM56 28h8v8h-8ZM0 36h8v8h-8ZM16 36h8v8h-8ZM32 36h8v8h-8ZM48 36h8v8h-8ZM8 44h8v8h-8ZM24 44h8v8h-8ZM40 44h8v8h-8ZM56 44h8v8h-8ZM0 52h8v8h-8ZM16 52h8v8h-8ZM32 52h8v8h-8ZM48 52h8v8h-8Z", rim: true },
  Medal: { lines: "M22 4L30 25M42 4L34 25M22 36a10 10 0 1 0 20 0a10 10 0 1 0 -20 0", width: 3.4, solid: "M28.5 36a3.5 3.5 0 1 0 7.0 0a3.5 3.5 0 1 0 -7.0 0" },
} satisfies Record<string, Drawing>;

export type HeartMark = keyof typeof MARKS;

export default function SeasonHeart({ mark, className }: { mark: HeartMark; className?: string }) {
  const { lines, width, solid, rim }: Drawing = MARKS[mark];
  return (
    <svg viewBox="4 6 56 52" aria-hidden="true" data-mark={mark} className={className}>
      <clipPath id="season-heart"><path d={HEART} /></clipPath>
      <path d={HEART} fill="#3f6b4c" />
      <g clipPath="url(#season-heart)" stroke="#fdfbf7" strokeLinecap="round" strokeLinejoin="round">
        {solid && <path d={solid} fill="#fdfbf7" stroke="none" />}
        {lines && <path d={lines} fill="none" strokeWidth={width} />}
      </g>
      {/* keeps the heart's edge whole where a pattern runs off it */}
      {rim && <path d={HEART} fill="none" stroke="#3f6b4c" strokeWidth={2.4} />}
    </svg>
  );
}
