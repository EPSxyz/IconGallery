export default function StructuredData({ data }: { data: object }) {
  // "<" is escaped so that no text in the data can close the script tag
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
