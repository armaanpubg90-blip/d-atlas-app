import { z } from "zod";

import { keysBetween, shiftKey } from "./dates";

/** Usage events are kept this long, so no range reaches further back. */
export const RETENTION_DAYS = 180;

export const ADMIN_RANGES = ["7d", "30d", "90d", "custom"] as const;
export type AdminRange = (typeof ADMIN_RANGES)[number];
const SPAN: Record<Exclude<AdminRange, "custom">, number> = { "7d": 7, "30d": 30, "90d": 90 };

/** Admin totals are grouped by UTC day in the database, so "today" here is the UTC day too. */
export const utcToday = (now = new Date()): string => now.toISOString().slice(0, 10);

const isDay = (k: string | undefined): k is string =>
  k !== undefined &&
  /^\d{4}-\d{2}-\d{2}$/.test(k) &&
  !Number.isNaN(Date.parse(k)) &&
  new Date(k).toISOString().startsWith(k);

/** First and last day of the chosen range, inclusive; null when custom dates are missing, reversed or out of reach. */
export function resolveRange(
  range: AdminRange,
  today: string,
  from?: string,
  to?: string,
): { from: string; to: string } | null {
  if (range !== "custom") return { from: shiftKey(today, 1 - SPAN[range]), to: today };
  if (
    !isDay(from) ||
    !isDay(to) ||
    from > to ||
    to > today ||
    from < shiftKey(today, -RETENTION_DAYS)
  )
    return null;
  return { from, to };
}

const summarySchema = z.object({
  visitors: z.number(),
  pageviews: z.number(),
  sessions: z.number(),
  signed_in_sessions: z.number(),
  avg_session_seconds: z.number().nullable(),
  events: z.record(z.string(), z.number()),
  referrers: z.array(z.object({ host: z.string(), sessions: z.number() })),
  pages: z.array(z.object({ path: z.string(), views: z.number() })),
  daily: z.array(z.object({ day: z.string(), visitors: z.number(), pageviews: z.number() })),
});
export type AdminSummary = z.infer<typeof summarySchema>;
export const parseSummary = (raw: unknown): AdminSummary => summarySchema.parse(raw);

export interface Kpis {
  visitors: number | null;
  pageviews: number | null;
  sessions: number | null;
  signedIn: number | null;
  avgSeconds: number | null;
  engagement: number | null;
}

/** Headline numbers. All null when the range holds no visits: nothing recorded is not the same as zero. */
export function kpis(s: AdminSummary): Kpis {
  if (s.sessions === 0)
    return {
      visitors: null,
      pageviews: null,
      sessions: null,
      signedIn: null,
      avgSeconds: null,
      engagement: null,
    };
  return {
    visitors: s.visitors,
    pageviews: s.pageviews,
    sessions: s.sessions,
    signedIn: s.signed_in_sessions,
    avgSeconds: s.avg_session_seconds,
    engagement: Object.values(s.events).reduce((a, b) => a + b, 0),
  };
}

export interface DayPoint {
  day: string;
  visitors: number | null;
  pageviews: number | null;
}

/** One point per day. A quiet day is 0; a day before counting began is null. */
export function dailySeries(
  s: AdminSummary,
  from: string,
  to: string,
  recordingSince: string | null,
): DayPoint[] {
  const byDay = new Map(s.daily.map((d) => [d.day, d]));
  return keysBetween(from, to).map((day) => {
    const hit = byDay.get(day);
    const empty = recordingSince === null || day < recordingSince ? null : 0;
    return { day, visitors: hit?.visitors ?? empty, pageviews: hit?.pageviews ?? empty };
  });
}

const EVENT_LABELS: Record<string, string> = {
  habit_completed: "Habits completed",
  sleep_logged: "Sleep logged",
  quote_shown: "Quotes shown",
};

/** Engagement by kind, largest first, including the tracked kinds that didn't happen. */
export function engagementRows(s: AdminSummary): { label: string; count: number }[] {
  return Object.entries({ habit_completed: 0, sleep_logged: 0, ...s.events })
    .map(([name, count]) => ({ label: EVENT_LABELS[name] ?? name, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null) return "–";
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  if (s < 3600) return s % 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s / 60}m`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

export const formatCount = (n: number | null): string =>
  n === null ? "–" : n.toLocaleString("en");
