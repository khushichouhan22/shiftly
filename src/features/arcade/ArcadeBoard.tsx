import { Avatar, cn } from "@/components/ui";
import type { ArcadeBoardRow } from "@/lib/arcade";

/** This week's best scores of the viewer's team. */
export function ArcadeBoard({ rows, className }: { rows: readonly ArcadeBoardRow[]; className?: string }) {
  if (rows.length === 0) {
    return <p className={cn("text-[13px] font-medium text-ink-soft", className)}>No scores this week yet. Set the first one!</p>;
  }
  return (
    <ol aria-label="Best scores this week" className={cn("flex flex-col gap-1", className)}>
      {rows.map((row) => (
        <li
          key={row.userId}
          className={cn("flex items-center gap-2.5 rounded-2xl px-2.5 py-1.5 text-[13px] font-bold", row.isMe && "bg-lime")}
        >
          <span className="w-5 flex-none text-center tabular-nums">{row.rank}</span>
          <Avatar name={row.name} avatarKey={row.avatarKey} size="sm" />
          <span className="min-w-0 flex-1 truncate">{row.isMe ? "You" : row.name}</span>
          <span className="flex-none font-extrabold tabular-nums">{row.score.toLocaleString("en-IN")}</span>
        </li>
      ))}
    </ol>
  );
}
