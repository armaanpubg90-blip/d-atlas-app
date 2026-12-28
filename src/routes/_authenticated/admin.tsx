import { createFileRoute, Link, type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { CalendarRange, LineChart as LineChartIcon, Lock, ShieldCheck, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";

import {
  Card,
  CardTitle,
  Empty,
  Field,
  LoadError,
  LoadingBlocks,
  PageHeader,
  Stat,
} from "@/components/app/ui";
import { ProgressBar } from "@/components/app/charts";
import { Button } from "@/components/ui/button";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import {
  ADMIN_RANGES,
  dailySeries,
  engagementRows,
  formatCount,
  formatDuration,
  kpis,
  resolveRange,
  RETENTION_DAYS,
  utcToday,
  type AdminRange,
  type DayPoint,
} from "@/lib/admin-stats";
import { adminRoleQuery, useAdminAnalytics } from "@/lib/data";
import { prettyDate, shiftKey, shortDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

const RANGE_LABEL: Record<AdminRange, string> = {
  "7d": "7 days",
  "30d": "30 days",
  "90d": "90 days",
  custom: "Custom",
};

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { range?: AdminRange; from?: string; to?: string } => {
    const range = ADMIN_RANGES.find((r) => r === s["range"]);
    if (range !== "custom") return range && range !== "7d" ? { range } : {};
    const from = s["from"];
    const to = s["to"];
    return {
      range,
      ...(typeof from === "string" ? { from } : {}),
      ...(typeof to === "string" ? { to } : {}),
    };
  },
  // Decides what this page shows. The numbers themselves are guarded again in the database, which refuses anyone who isn't an admin.
  beforeLoad: async ({ context }) => ({
    isAdmin: await context.queryClient.fetchQuery({
      ...adminRoleQuery(context.user.id),
      staleTime: 60_000,
    }),
  }),
  head: () => ({
    meta: [
      { title: "Admin — D-Atlas" },
      { name: "description", content: "Owner dashboard for D-Atlas." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
  errorComponent: AdminError,
});

function AdminError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <LoadError
      error={error instanceof Error ? error : new Error("Something went wrong.")}
      onRetry={() => {
        void router.invalidate();
        reset();
      }}
    />
  );
}

function AdminPage() {
  const { isAdmin } = Route.useRouteContext();
  if (isAdmin) return <Dashboard />;
  return (
    <div>
      <PageHeader title="Not available" />
      <Card>
        <Empty
          icon={Lock}
          title="This page is for the app's owner"
          text="Your account doesn't have admin access."
          action={
            <Button asChild variant="outline" size="sm">
              <Link to="/home">Back to Home</Link>
            </Button>
          }
        />
      </Card>
    </div>
  );
}

function Dashboard() {
  const { user } = Route.useRouteContext();
  const { range = "7d", from, to } = Route.useSearch();
  const navigate = Route.useNavigate();
  const today = utcToday();
  const days = resolveRange(range, today, from, to);

  const choose = (r: AdminRange) => {
    const start = days ?? { from: shiftKey(today, -6), to: today };
    void navigate({
      to: ".",
      search: r === "custom" ? { range: r, ...start } : { range: r },
      replace: true,
      resetScroll: false,
    });
  };
  const setDay = (key: "from" | "to", value: string) =>
    void navigate({
      to: ".",
      search: (prev) => ({ ...prev, [key]: value }),
      replace: true,
      resetScroll: false,
    });

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Owner" title="Admin" />

      <div>
        <div
          className="grid grid-cols-4 gap-1 rounded-full border border-border p-1"
          role="group"
          aria-label="Date range"
        >
          {ADMIN_RANGES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={range === r}
              onClick={() => choose(r)}
              className={cn(
                "h-9 rounded-full text-xs font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                range === r
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {RANGE_LABEL[r]}
            </button>
          ))}
        </div>
        {range === "custom" ? (
          <div className="mt-4 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
            <Field label="From" htmlFor="admin-from">
              <Input
                id="admin-from"
                type="date"
                min={shiftKey(today, -RETENTION_DAYS)}
                max={today}
                value={from ?? ""}
                onChange={(e) => setDay("from", e.target.value)}
              />
            </Field>
            <Field label="To" htmlFor="admin-to">
              <Input
                id="admin-to"
                type="date"
                min={shiftKey(today, -RETENTION_DAYS)}
                max={today}
                value={to ?? ""}
                onChange={(e) => setDay("to", e.target.value)}
              />
            </Field>
          </div>
        ) : null}
        {days ? (
          <p className="mt-3 text-xs text-muted-foreground">
            {prettyDate(days.from)} to {prettyDate(days.to)} · days in UTC
          </p>
        ) : null}
      </div>

      {days ? (
        <Analytics from={days.from} to={days.to} />
      ) : (
        <Card>
          <Empty
            icon={CalendarRange}
            title="Choose a valid range"
            text={`The start must come before the end, within the last ${RETENTION_DAYS} days.`}
          />
        </Card>
      )}

      <Card>
        <CardTitle aside="Not connected">Earnings</CardTitle>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
          <Wallet
            className="mt-0.5 size-5 text-muted-foreground"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-sm">No revenue source connected</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Revenue appears here once a payment provider is connected. Until then there is nothing
              to report, and visits are never turned into an estimate.
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <CardTitle>Account</CardTitle>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
          <ShieldCheck
            className="mt-0.5 size-5 text-success"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="truncate text-sm">{user.email}</p>
            <p className="mt-0.5 text-xs text-success">Admin access confirmed</p>
          </div>
        </div>
      </Card>
    </div>
  );
}

function Analytics({ from, to }: { from: string; to: string }) {
  const { data, error, refetch } = useAdminAnalytics(from, to);
  if (error) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!data) return <LoadingBlocks rows={4} />;

  const { summary, recordingSince } = data;
  const k = kpis(summary);
  const engagement = engagementRows(summary);

  return (
    <>
      <section aria-label="Overview" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Visitors" value={formatCount(k.visitors)} hint="Unique" />
        <Stat label="Page views" value={formatCount(k.pageviews)} />
        <Stat label="Sessions" value={formatCount(k.sessions)} />
        <Stat label="Signed in" value={formatCount(k.signedIn)} hint="Sessions" />
        <Stat label="Avg. visit" value={formatDuration(k.avgSeconds)} hint="Per session" />
        <Stat label="Engagement" value={formatCount(k.engagement)} hint="Habits and sleep" />
      </section>

      {summary.sessions === 0 ? (
        <Card>
          <Empty
            icon={LineChartIcon}
            title="No data yet"
            text={
              recordingSince === null
                ? "Numbers appear after the first visit to the published app."
                : "No visits were recorded in these dates."
            }
          />
        </Card>
      ) : (
        <>
          <Card>
            <CardTitle
              aside={
                recordingSince !== null && recordingSince > from
                  ? `Counting since ${shortDate(recordingSince)}`
                  : undefined
              }
            >
              Daily visits
            </CardTitle>
            <DailyChart rows={dailySeries(summary, from, to, recordingSince)} />
          </Card>
          <Card>
            <CardTitle aside="Views">Top pages</CardTitle>
            <Ranked rows={summary.pages.map((p) => ({ label: p.path, count: p.views }))} />
          </Card>
          <Card>
            <CardTitle aside="Sessions">Where visits come from</CardTitle>
            <Ranked
              rows={summary.referrers.map((r) => ({
                label: r.host || "Direct or unknown",
                count: r.sessions,
              }))}
            />
          </Card>
          <Card>
            <CardTitle aside="Times">Engagement</CardTitle>
            <Ranked rows={engagement} />
          </Card>
        </>
      )}
    </>
  );
}

const CHART: ChartConfig = {
  pageviews: { label: "Page views", color: "var(--chart-5)" },
  visitors: { label: "Visitors", color: "var(--chart-1)" },
};

function DailyChart({ rows }: { rows: DayPoint[] }) {
  const showDots = rows.length <= 31 || rows.filter((r) => r.visitors !== null).length < 2;
  return (
    <div>
      <div className="mb-3 flex gap-4 text-xs text-muted-foreground" aria-hidden="true">
        <Key className="bg-chart-1">Visitors</Key>
        <Key className="bg-chart-5">Page views</Key>
      </div>
      <ChartContainer
        config={CHART}
        className="aspect-auto h-52 w-full"
        role="group"
        aria-label="Daily visitors and page views. The same numbers are in the table below."
      >
        <ComposedChart
          data={rows}
          margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
          accessibilityLayer
        >
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="day"
            tickFormatter={shortDate}
            tickLine={false}
            axisLine={false}
            minTickGap={28}
            tickMargin={8}
          />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_, items) => prettyDate(String(items[0]?.payload.day))}
              />
            }
          />
          <Bar
            dataKey="pageviews"
            fill="var(--color-pageviews)"
            radius={[3, 3, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          />
          <Line
            dataKey="visitors"
            type="monotone"
            stroke="var(--color-visitors)"
            strokeWidth={2}
            dot={showDots ? { r: 2.5, fill: "var(--color-visitors)" } : false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ChartContainer>
      <details className="mt-4 text-sm">
        <summary className="w-fit cursor-pointer rounded-sm py-1 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
          Daily numbers
        </summary>
        <div className="mt-2 max-h-72 overflow-y-auto">
          <table className="w-full tabular-nums">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="py-2 text-left font-normal">
                  Day
                </th>
                <th scope="col" className="py-2 text-right font-normal">
                  Visitors
                </th>
                <th scope="col" className="py-2 text-right font-normal">
                  Page views
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {[...rows].reverse().map((r) => (
                <tr key={r.day}>
                  <th scope="row" className="py-2 text-left font-normal">
                    {shortDate(r.day)}
                  </th>
                  <td className="py-2 text-right">{formatCount(r.visitors)}</td>
                  <td className="py-2 text-right">{formatCount(r.pageviews)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function Key({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("size-2 rounded-full", className)} />
      {children}
    </span>
  );
}

/** Labelled bars, each measured against the largest. */
function Ranked({ rows }: { rows: { label: string; count: number }[] }) {
  const top = Math.max(1, ...rows.map((r) => r.count));
  if (rows.length === 0) return <p className="py-3 text-sm text-muted-foreground">No data yet</p>;
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-sm">
            <span className="truncate" title={r.label}>
              {r.label}
            </span>
            <span className="tabular-nums text-muted-foreground">{formatCount(r.count)}</span>
          </div>
          <div aria-hidden="true">
            <ProgressBar value={(r.count / top) * 100} />
          </div>
        </li>
      ))}
    </ul>
  );
}
