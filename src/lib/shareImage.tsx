// The preview picture that appears when a page's link is shared. Server only.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };

export async function shareImage({ eyebrow, title, lines, signed = true }: { eyebrow: string; title: string; lines: string[]; signed?: boolean }) {
  const playfair = await readFile(join(process.cwd(), "src/assets/PlayfairDisplay-Bold.ttf"));
  const titleSize = title.length > 44 ? 60 : title.length > 26 ? 76 : 100;
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#3a2e1e", padding: 28, fontFamily: "Playfair" }}>
        <div
          style={{
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between",
            width: "100%", height: "100%", background: "#e8dfc8", border: "3px solid #c9b98a", color: "#2c2c2c",
            padding: "44px 60px", textAlign: "center",
          }}
        >
          <div style={{ display: "flex", fontSize: 28, letterSpacing: 5, color: "#6b5c42" }}>{eyebrow.toUpperCase()}</div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ display: "flex", fontSize: titleSize, lineHeight: 1.1, justifyContent: "center" }}>{title}</div>
            <div style={{ display: "flex", width: 120, height: 4, background: "#4a7c59", margin: "30px 0 24px" }} />
            {lines.map((line) => (
              <div key={line} style={{ display: "flex", fontSize: line.length > 46 ? 30 : 38, lineHeight: 1.35, color: "#4a3e2e", justifyContent: "center" }}>{line}</div>
            ))}
          </div>
          <div style={{ display: "flex", fontSize: 32, color: "#3a2e1e" }}>{signed ? "Fan Funds" : " "}</div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Playfair", data: playfair, weight: 700, style: "normal" }] }
  );
}
