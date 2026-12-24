import { sportStyle } from "@/lib/sports";

const artId = (sport: string) => `art-${sport.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

// Each drawing is sent once per page, and every card then points to it.
export function SportArtDefs({ sports }: { sports: string[] }) {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      {sports.map((sport) => (
        <symbol key={sport} id={artId(sport)} viewBox="0 0 100 100">
          <path d={sportStyle(sport).path} fill="none" stroke="#fdfbf7" strokeOpacity={0.6} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
        </symbol>
      ))}
    </svg>
  );
}

export default function SportArt({ sport, className }: { sport: string; className?: string }) {
  return (
    <svg aria-hidden="true" className={className}>
      <use href={`#${artId(sport)}`} />
    </svg>
  );
}
