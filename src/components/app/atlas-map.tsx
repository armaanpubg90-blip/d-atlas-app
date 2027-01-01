import { Link } from "@tanstack/react-router";
import { ChevronRight, Flag } from "lucide-react";

import { Card, LoadError, LoadingBlocks } from "./ui";
import { useRewards } from "@/lib/data";
import { shiftKey } from "@/lib/dates";
import { RANKS, campProgress, nextRank, visibleHero } from "@/lib/rewards";
import { cn } from "@/lib/utils";

/** One camp per rank, climbing from the valley to the summit. */
const CAMPS = [[24, 196], [96, 168], [70, 124], [168, 112], [214, 66], [292, 30]] as const;
const ROUTE = `M${CAMPS.map((c) => c.join(" ")).join(" L")}`;
const CONTOURS = [18, 36, 56, 80, 108, 140];

export function AtlasMap() {
  const q = useRewards();
  if (q.error) return <LoadError error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data) return <LoadingBlocks rows={2} />;
  const d = q.data;
  const next = nextRank(d);
  const { camp, part } = campProgress(d.total);
  const from = CAMPS[camp]!;
  const to = CAMPS[camp + 1] ?? from;
  const x = from[0] + (to[0] - from[0]) * part;
  const y = from[1] + (to[1] - from[1]) * part;
  const walked = `M${[...CAMPS.slice(0, camp + 1).map((c) => c.join(" ")), `${x} ${y}`].join(" L")}`;
  const days = Array.from({ length: 30 }, (_, i) => shiftKey(d.today, i - 29));
  const state = new Map(d.history.map((h) => [h.day, h.state]));
  const hero = visibleHero(d);

  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-start justify-between gap-3 p-5 pb-0">
        <div>
          <p className="eyebrow">Your atlas{hero ? ` · ${hero}` : ""}</p>
          <h2 className="font-display mt-1 text-3xl">{d.rank} camp</h2>
        </div>
        <Link to="/profile" className="inline-flex min-h-11 items-center text-sm text-primary">
          Collection <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      <svg viewBox="0 0 320 220" className="w-full text-primary" role="img" aria-label={next ? `${next.points - d.total} points to ${next.name} camp` : "You reached the Atlas summit"}>
        <g fill="none" stroke="currentColor" strokeOpacity="0.1">
          {CONTOURS.map((r) => (
            <path key={r} d={`M${292 - r * 1.5} 30 C${292 - r * 1.4} ${30 - r} ${292 + r} ${30 - r * 0.7} ${292 + r * 1.1} 30 S${292 + r * 0.2} ${30 + r * 1.3} ${292 - r * 0.6} ${30 + r} S${292 - r * 1.6} ${30 + r * 0.6} ${292 - r * 1.5} 30Z`} />
          ))}
        </g>
        <path d={ROUTE} fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round" />
        <path d={walked} pathLength={1} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="animate-trail" />
        {CAMPS.map(([cx, cy], i) => (
          <g key={RANKS[i]!.name}>
            <circle cx={cx} cy={cy} r="5" className={i <= camp ? "fill-primary" : "fill-card"} stroke="currentColor" strokeWidth="1.5" />
            <text x={i === 5 ? cx - 10 : cx + 10} y={cy + 14} textAnchor={i === 5 ? "end" : "start"} className={cn("text-[10px]", i <= camp ? "fill-foreground" : "fill-muted-foreground")}>
              {RANKS[i]!.name}
            </text>
          </g>
        ))}
        <circle cx={x} cy={y} r="11" fill="none" stroke="currentColor" className="animate-here" />
        <circle cx={x} cy={y} r="4" className="fill-foreground" />
      </svg>

      <div className="space-y-4 border-t border-border p-5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm">
            {next ? <><span className="text-2xl tabular-nums">{(next.points - d.total).toLocaleString()}</span> points to {next.name}</> : "Summit reached."}
          </p>
          <p className="text-xs tabular-nums text-muted-foreground">{d.daily}/110 today</p>
        </div>
        <div className="flex justify-between" role="img" aria-label={`Last 30 days, current streak ${d.streak}`}>
          {days.map((day) => (
            <span key={day} className={cn("h-5 w-1.5 rounded-full", state.get(day) === "done" ? "bg-primary" : state.get(day) === "rest" ? "border border-primary" : "bg-track", day === d.today && "ring-1 ring-foreground/60")} />
          ))}
        </div>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Flag className="size-4 shrink-0 text-primary" strokeWidth={1.5} aria-hidden="true" />
          {state.has(d.today)
            ? `Today is on the map. ${d.streak} day streak.`
            : d.streak > 0
              ? `Tick one habit today to keep your ${d.streak} day streak.`
              : "Tick one habit to start your trail."}
        </p>
      </div>
    </Card>
  );
}
