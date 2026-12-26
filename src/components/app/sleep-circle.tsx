import { ProgressRing } from "@/components/app/charts";
import type { SleepLog } from "@/lib/data";
import { prettyDate } from "@/lib/dates";
import { SLEEP_GOAL_HOURS, sleepSummary, type SleepRange } from "@/lib/stats";
import { cn } from "@/lib/utils";

export const SLEEP_RANGES = ["day", "week", "month"] as const satisfies readonly SleepRange[];
const RANGE_TITLE: Record<SleepRange, string> = { day: "Last night", week: "7-day average", month: "30-day average" };

/** The one sleep circle: hours against the 8-hour goal for last night, the last 7 days or the last 30 days. */
export function SleepCircle({
  rows,
  today,
  range,
  onRange,
  size = 184,
}: {
  rows: Pick<SleepLog, "sleep_date" | "hours" | "bedtime" | "wake_time">[];
  today: string;
  range: SleepRange;
  onRange: (range: SleepRange) => void;
  size?: number;
}) {
  const summary = sleepSummary(
    rows.map((r) => ({ sleep_date: r.sleep_date, hours: Number(r.hours) })),
    today,
    range,
  );
  const lastNight = rows.find((r) => r.sleep_date === today) ?? null;
  const detail =
    range !== "day"
      ? `${summary.nights} of ${summary.span} nights logged`
      : !lastNight
        ? "Not logged yet"
        : lastNight.bedtime && lastNight.wake_time
          ? `${lastNight.bedtime.slice(0, 5)} to ${lastNight.wake_time.slice(0, 5)}`
          : prettyDate(today);

  return (
    <div>
      <div className="mb-6 grid grid-cols-3 gap-1 rounded-full border border-border p-1" role="group" aria-label="Sleep period">
        {SLEEP_RANGES.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={range === r}
            onClick={() => onRange(r)}
            className={cn(
              "h-9 rounded-full text-xs font-medium capitalize transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
              range === r ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {r}
          </button>
        ))}
      </div>
      <div className="flex flex-col items-center text-center">
        <ProgressRing
          value={summary.pct}
          size={size}
          stroke={8}
          label={summary.hours === null ? `${RANGE_TITLE[range]}: no sleep logged` : `${RANGE_TITLE[range]}: ${summary.hours} hours, ${summary.pct}% of the ${SLEEP_GOAL_HOURS} hour goal`}
        >
          <span className="text-4xl font-light tabular-nums tracking-tight">
            {summary.hours === null ? "–" : summary.hours}
            {summary.hours === null ? null : <span className="text-lg text-muted-foreground"> h</span>}
          </span>
          <span className="mt-1 text-xs text-muted-foreground">{summary.pct === null ? "No sleep logged" : `${summary.pct}% of ${SLEEP_GOAL_HOURS} h goal`}</span>
        </ProgressRing>
        <p className="mt-5 text-sm font-medium">{RANGE_TITLE[range]}</p>
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}
