import { safeUrl } from "@/lib/format";
import type { Source } from "@/lib/icons";

export default function SourceLinks({ sources }: { sources: Source[] }) {
  const ok = (sources ?? []).filter((x) => safeUrl(x.url));
  if (ok.length === 0) return null;
  return (
    <p className="text-[11px] text-[#6b6252] font-sans">
      {ok.length === 1 ? "Source: " : "Sources: "}
      {ok.map((x, i) => (
        <span key={x.url}>
          {i > 0 && ", "}
          <a href={x.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-[#2c2c2c]">
            {x.publisher || new URL(x.url).hostname}
          </a>
        </span>
      ))}
    </p>
  );
}
