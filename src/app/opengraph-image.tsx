import { ImageResponse } from "next/og";

export const alt = "Fan Funds: the charities your favorite athletes champion";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#3a2e1e", padding: 28 }}>
        <div
          style={{
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            width: "100%", height: "100%", background: "#e8dfc8", border: "3px solid #c9b98a", color: "#2c2c2c",
          }}
        >
          <div style={{ fontSize: 112, fontWeight: 700 }}>Fan Funds</div>
          <div style={{ width: 120, height: 3, background: "#4a7c59", margin: "28px 0" }} />
          <div style={{ fontSize: 40, color: "#4a3e2e" }}>The charities your favorite athletes champion</div>
        </div>
      </div>
    ),
    size
  );
}
