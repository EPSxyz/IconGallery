// Lets the private review page be added to a phone's home screen as its own app.
export function GET() {
  return Response.json(
    {
      id: "/review",
      name: "Fan Funds Review",
      short_name: "FF Review",
      start_url: "/review",
      scope: "/review",
      display: "standalone",
      background_color: "#fdfbf7",
      theme_color: "#fdfbf7",
      icons: [{ src: "/review-icon.png", sizes: "512x512", type: "image/png", purpose: "any" }],
    },
    { headers: { "Content-Type": "application/manifest+json" } },
  );
}
