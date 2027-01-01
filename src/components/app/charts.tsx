import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Circular progress. A null value renders an empty ring and a dash, never a made-up number. */
export function ProgressRing({ value, size = 132, stroke = 8, label, children, variant }: { value: number | null; size?: number; stroke?: number; label: string; children?: ReactNode; variant?: "Anchor" | "Iron Will" | "Momentum" | undefined }) {
  if (variant) stroke += 3;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  // Starts empty so the ring sweeps to its value after mounting.
  const [shown, setShown] = useState(0);
  useEffect(() => setShown(value ?? 0), [value]);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={children ? label : value === null ? `${label}: no data` : `${label}: ${value}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" className="stroke-track" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          className="stroke-primary transition-[stroke-dashoffset] duration-[400ms] ease-out"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * Math.min(shown, 100)) / 100}
        />
        {variant === "Iron Will" ? <circle cx={size / 2} cy={size / 2} r={r} fill="none" className="stroke-background" strokeWidth={stroke + 1} strokeDasharray={`2 ${c / 24 - 2}`} /> : null}
        {variant === "Momentum" ? <circle cx={size / 2} cy={size / 2} r={r - stroke} fill="none" className="stroke-primary/60" strokeWidth={2} /> : null}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {children ?? (
          <span className="text-3xl font-light tabular-nums tracking-tight">
            {value === null ? "–" : value}
            {value === null ? null : <span className="text-base text-muted-foreground">%</span>}
          </span>
        )}
      </div>
    </div>
  );
}

export function ProgressBar({ value, className }: { value: number | null; className?: string }) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-track", className)} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value ?? 0}>
      <div className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out" style={{ width: `${Math.min(value ?? 0, 100)}%` }} />
    </div>
  );
}

export interface Bar {
  key: string;
  label: string;
  /** 0 to max, or null when there is no data for this slot. */
  value: number | null;
  title: string;
  highlight?: boolean;
}

/** Bar chart drawn from real values only. Slots without data show as a faint tick. */
export function BarChart({ bars, max = 100, height = 96, showLabels = true }: { bars: Bar[]; max?: number; height?: number; showLabels?: boolean }) {
  const top = Math.max(max, 1);
  return (
    <div>
      <div className="flex items-end gap-1" style={{ height }} role="img" aria-label={bars.map((b) => b.title).join(". ")}>
        {bars.map((b) => (
          <div key={b.key} className="flex h-full min-w-0 flex-1 items-end" title={b.title}>
            <div
              className={cn(
                "w-full rounded-t-sm transition-[height] duration-700 ease-out",
                b.value === null ? "bg-track" : b.highlight ? "bg-primary" : "bg-primary/45",
              )}
              style={{ height: b.value === null ? 2 : `${Math.max((Math.min(b.value, top) / top) * 100, b.value > 0 ? 4 : 2)}%` }}
            />
          </div>
        ))}
      </div>
      {showLabels ? (
        <div className="mt-2 flex gap-1">
          {bars.map((b) => (
            <span key={b.key} className={cn("min-w-0 flex-1 truncate text-center text-[10px] tabular-nums", b.highlight ? "text-foreground" : "text-muted-foreground")}>
              {b.label}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Up, down or unchanged against an earlier period. Hidden when either side has no data. */
export function Delta({ current, previous, unit = "", suffix }: { current: number | null; previous: number | null; unit?: string; suffix: string }) {
  if (current === null || previous === null) return <span className="text-xs text-muted-foreground">No earlier data to compare</span>;
  const diff = Math.round((current - previous) * 10) / 10;
  return (
    <span className={cn("text-xs tabular-nums", diff > 0 ? "text-success" : diff < 0 ? "text-destructive" : "text-muted-foreground")}>
      {diff > 0 ? "▲" : diff < 0 ? "▼" : "•"} {diff === 0 ? "Same as" : `${Math.abs(diff)}${unit} ${diff > 0 ? "more than" : "less than"}`} {suffix}
    </span>
  );
}

export type DotState = "done" | "missed" | "off";

/** One day of a habit: solid when done, hollow when missed, a faint speck when the day doesn't count. Today gets an outer ring. */
export function HabitDot({ state, today = false, small = false }: { state: DotState; today?: boolean; small?: boolean }) {
  const dot = small ? "size-4" : "size-5";
  return (
    <span
      className={cn(
        "flex items-center justify-center rounded-full transition-transform duration-200 group-active:scale-90",
        small ? "size-6" : "size-7",
        today ? "outline-2 outline-offset-2 outline-primary" : "",
      )}
    >
      <span
        className={cn(
          "rounded-full transition-all duration-300",
          state === "done" ? `${dot} bg-primary shadow-[0_0_10px] shadow-primary/40` : state === "missed" ? `${dot} border-2 border-muted-foreground/70` : "size-1.5 bg-muted-foreground/40",
        )}
      />
    </span>
  );
}
