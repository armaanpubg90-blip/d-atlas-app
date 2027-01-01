import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { addMonths, format, parse, startOfMonth, startOfWeek, subMonths } from "date-fns";
import { ChevronLeft, ChevronRight, Copy, LineChart, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { BarChart, Delta, ProgressBar, ProgressRing } from "@/components/app/charts";
import { Card, CardTitle, Empty, LoadError, LoadingBlocks, PageHeader, Stat } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { keys, useDataset, useLessons, useMonthJournal, useReflection } from "@/lib/data";
import { fromKey, keysBetween, shiftKey, shortDate, todayKey, toKey } from "@/lib/dates";
import { writeMonthlyReflection } from "@/lib/reflection.functions";
import { buildReflectionFacts, buildReport } from "@/lib/report";
import { dayProgress, habitRate, habitStreak, monthSummary, overallStreak, rangeProgress, type Dataset, type Index, type MonthSummary } from "@/lib/stats";

const TABS = ["overview", "month", "report"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/_authenticated/growth")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab; month?: string } => {
    const tab = TABS.find((t) => t === s["tab"]);
    const month = s["month"];
    return {
      ...(tab && tab !== "overview" ? { tab } : {}),
      ...(typeof month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? { month } : {}),
    };
  },
  head: () => ({ meta: [{ title: "Growth — D-Atlas" }, { name: "description", content: "Analytics and monthly reports calculated from your saved habits, journal, reading and wellness records." }] }),
  component: GrowthPage,
});

function GrowthPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { dataset, index, isLoading, error, refetch } = useDataset();
  const tab = search.tab ?? "overview";
  const today = todayKey();
  const thisMonth = startOfMonth(new Date());
  const month = search.month ? parse(search.month, "yyyy-MM", new Date()) : thisMonth;

  const [slide, setSlide] = useState("");
  const go = (nextTab: Tab, nextMonth: Date) => {
    const step = TABS.indexOf(nextTab) - TABS.indexOf(tab) || nextMonth.getTime() - month.getTime();
    setSlide(step > 0 ? "animate-from-right" : "animate-from-left");
    void navigate({
      to: ".",
      search: {
        ...(nextTab !== "overview" ? { tab: nextTab } : {}),
        ...(toKey(nextMonth) === toKey(thisMonth) ? {} : { month: format(nextMonth, "yyyy-MM") }),
      },
      replace: true,
    });
  };
  const setMonth = (m: Date) => go(tab, m);

  return (
    <div>
      <PageHeader eyebrow="Analytics" title="Growth" />
      <Tabs value={tab} onValueChange={(v) => go(TABS.find((t) => t === v) ?? "overview", month)}>
        <TabsList className="mb-4 grid w-full grid-cols-3">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="month">Month</TabsTrigger>
          <TabsTrigger value="report">Report</TabsTrigger>
        </TabsList>

        {error ? (
          <LoadError error={error} onRetry={refetch} />
        ) : isLoading || !dataset || !index ? (
          <LoadingBlocks rows={4} />
        ) : (
          <>
            <TabsContent value="overview" className={slide}>
              <Overview ds={dataset} index={index} today={today} />
            </TabsContent>
            <TabsContent value="month" className={slide}>
              <div key={toKey(month)} className={slide}>
              <MonthNav month={month} max={thisMonth} onChange={setMonth} />
              <MonthDashboard cur={monthSummary(dataset, index, month, today)} prev={monthSummary(dataset, index, subMonths(month, 1), today)} month={month} today={today} />
              </div>
            </TabsContent>
            <TabsContent value="report" className={slide}>
              <div key={toKey(month)} className={slide}>
              <MonthNav month={month} max={thisMonth} onChange={setMonth} />
              <MonthReport cur={monthSummary(dataset, index, month, today)} prev={monthSummary(dataset, index, subMonths(month, 1), today)} month={month} />
              </div>
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  );
}

function MonthNav({ month, max, onChange }: { month: Date; max: Date; onChange: (m: Date) => void }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => onChange(addMonths(month, -1))}>
        <ChevronLeft aria-hidden="true" />
      </Button>
      <p className="font-display text-2xl" aria-live="polite">
        {format(month, "MMMM yyyy")}
      </p>
      <Button variant="ghost" size="icon" aria-label="Next month" disabled={toKey(month) >= toKey(max)} onClick={() => onChange(addMonths(month, 1))}>
        <ChevronRight aria-hidden="true" />
      </Button>
    </div>
  );
}

const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const show = (pct: number | null) => (pct === null ? "–" : `${pct}%`);
const avgOf = (xs: number[]): number | null => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

function Overview({ ds, index, today }: { ds: Dataset; index: Index; today: string }) {
  const now = new Date();
  const weekStart = toKey(startOfWeek(now, { weekStartsOn: 1 }));
  const day = dayProgress(index, today);
  const yesterday = dayProgress(index, shiftKey(today, -1));
  const week = rangeProgress(index, weekStart, today, today);
  const lastWeek = rangeProgress(index, shiftKey(weekStart, -7), shiftKey(weekStart, -1), today);
  const month = monthSummary(ds, index, now, today);
  const lastMonth = monthSummary(ds, index, subMonths(now, 1), today);

  const hasAny = ds.habits.length + ds.tasks.length + ds.journalDates.length + ds.sessions.length + ds.sleep.length + ds.activities.length > 0;
  if (!hasAny)
    return (
      <Card>
        <Empty icon={LineChart} title="Nothing to analyse yet" text="Your analytics appear here as soon as you record habits, journal entries, reading or wellness. Nothing is estimated." />
      </Card>
    );

  const last14 = keysBetween(shiftKey(today, -13), today);
  const weeks = Array.from({ length: 8 }, (_, i) => shiftKey(weekStart, -7 * (7 - i)));
  const months = Array.from({ length: 6 }, (_, i) => subMonths(startOfMonth(now), 5 - i));
  const from30 = shiftKey(today, -29);
  const from60 = shiftKey(today, -59);
  const in30 = (d: string) => d >= from30 && d <= today;
  const inPrev30 = (d: string) => d >= from60 && d < from30;
  const pages = (f: (d: string) => boolean) => ds.sessions.filter((s) => f(s.session_date)).reduce((a, s) => a + s.pages_read, 0);
  const sleep30 = ds.sleep.filter((s) => in30(s.sleep_date));
  const sleepPrev = ds.sleep.filter((s) => inPrev30(s.sleep_date));
  const acts30 = ds.activities.filter((a) => in30(a.activity_date));
  const actsPrev = ds.activities.filter((a) => inPrev30(a.activity_date));
  const minutes = (xs: typeof acts30) => xs.reduce((a, x) => a + x.duration_minutes, 0);
  const activeDays = keysBetween(from30, today).filter((d) => (index.byDate.get(d)?.size ?? 0) > 0).length;
  const prevActiveDays = keysBetween(from60, shiftKey(from30, -1)).filter((d) => (index.byDate.get(d)?.size ?? 0) > 0).length;

  return (
    <div className="space-y-4">
      <Card>
        <CardTitle>Progress</CardTitle>
        <div className="space-y-4">
          {(
            [
              ["Today", day.pct, yesterday.pct, "yesterday"],
              ["This week", week.pct, lastWeek.pct, "last week"],
              ["This month", month.progress.pct, lastMonth.progress.pct, "last month"],
            ] as const
          ).map(([label, cur, prev, suffix]) => (
            <div key={label}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3">
                <span className="text-sm">{label}</span>
                <span className="text-lg font-light tabular-nums">{show(cur)}</span>
              </div>
              <ProgressBar value={cur} />
              <div className="mt-1.5">
                <Delta current={cur} previous={prev} unit=" pts" suffix={suffix} />
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardTitle aside="Last 14 days">Daily progress</CardTitle>
        <BarChart
          bars={last14.map((d, i) => {
            const p = dayProgress(index, d);
            return { key: d, label: i % 2 === 1 ? format(fromKey(d), "d") : "", value: p.pct, highlight: d === today, title: `${shortDate(d)}: ${p.pct === null ? "nothing scheduled" : `${p.pct}%`}` };
          })}
        />
      </Card>

      <Card>
        <CardTitle aside="Last 8 weeks">Weekly progress</CardTitle>
        <BarChart
          bars={weeks.map((w) => {
            const p = rangeProgress(index, w, shiftKey(w, 6), today);
            return { key: w, label: format(fromKey(w), "d/M"), value: p.pct, highlight: w === weekStart, title: `Week of ${shortDate(w)}: ${p.pct === null ? "nothing scheduled" : `${p.pct}%`}` };
          })}
        />
      </Card>

      <Card>
        <CardTitle aside="Last 6 months">Monthly progress</CardTitle>
        <BarChart
          bars={months.map((m) => {
            const s = monthSummary(ds, index, m, today);
            return { key: toKey(m), label: format(m, "MMM"), value: s.progress.pct, highlight: toKey(m) === toKey(startOfMonth(now)), title: `${format(m, "MMMM yyyy")}: ${s.progress.pct === null ? "nothing scheduled" : `${s.progress.pct}%`}` };
          })}
        />
      </Card>

      <Card>
        <CardTitle aside="Last 30 days">Habit completion</CardTitle>
        {ds.habits.length === 0 ? (
          <p className="text-sm text-muted-foreground">No habits to report on.</p>
        ) : (
          <ul className="space-y-4">
            {index.habits.map((h) => {
              const r = habitRate(index, h, from30, today, today);
              return (
                <li key={h.id}>
                  <div className="mb-1.5 grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-sm">
                    <span className="truncate">{h.name}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {r.done}/{r.due} · {show(r.pct)} · {habitStreak(index, h.id, today)}d streak
                    </span>
                  </div>
                  <ProgressBar value={r.pct} />
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card>
        <CardTitle aside="Last 30 days">Consistency</CardTitle>
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Current streak" value={overallStreak(index, today)} hint="days with a habit done" />
          <Stat label="Active days" value={`${activeDays}/30`} hint={<Delta current={activeDays} previous={ds.habits.length ? prevActiveDays : null} suffix="the 30 days before" />} />
        </div>
      </Card>

      <Card>
        <CardTitle aside="Last 30 days">Reading</CardTitle>
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Pages read" value={pages(in30)} hint={<Delta current={pages(in30)} previous={ds.sessions.length ? pages(inPrev30) : null} suffix="the 30 days before" />} />
          <Stat label="Sessions" value={ds.sessions.filter((s) => in30(s.session_date)).length} hint={`${new Set(ds.sessions.filter((s) => in30(s.session_date)).map((s) => s.session_date)).size} days with reading`} />
        </div>
      </Card>

      <Card>
        <CardTitle aside="Last 30 days">Wellness</CardTitle>
        <div className="grid grid-cols-2 gap-3">
          <Stat
            label="Average sleep"
            value={avgOf(sleep30.map((s) => s.hours)) === null ? "–" : `${avgOf(sleep30.map((s) => s.hours))} h`}
            hint={sleep30.length === 0 ? "No sleep logged" : <Delta current={avgOf(sleep30.map((s) => s.hours))} previous={avgOf(sleepPrev.map((s) => s.hours))} unit=" h" suffix="the 30 days before" />}
          />
          <Stat label="Nights logged" value={`${sleep30.length}/30`} />
          <Stat label="Active minutes" value={minutes(acts30)} hint={<Delta current={minutes(acts30)} previous={ds.activities.length ? minutes(actsPrev) : null} suffix="the 30 days before" />} />
          <Stat label="Exercise sessions" value={acts30.filter((a) => a.kind === "exercise").length} />
        </div>
      </Card>
    </div>
  );
}

function MonthDashboard({ cur, prev, month, today }: { cur: MonthSummary; prev: MonthSummary; month: Date; today: string }) {
  const prevLabel = format(subMonths(month, 1), "MMMM");
  return (
    <div className="space-y-4">
      <Card>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5">
          <ProgressRing value={cur.progress.pct} label="Monthly completion" />
          <div className="min-w-0 space-y-2">
            <p className="eyebrow">Monthly completion</p>
            <p className="text-sm text-muted-foreground">
              {cur.isFuture ? "This month hasn't started." : cur.progress.total === 0 ? "No habits or tasks were scheduled." : `${cur.progress.done} of ${cur.progress.total} scheduled habits and tasks done${cur.through < cur.end ? " so far" : ""}.`}
            </p>
            <Delta current={cur.progress.pct} previous={prev.progress.pct} unit=" pts" suffix={prevLabel} />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Stat label="Habits completed" value={cur.progress.habitsDone} hint={cur.progress.habitsDue ? `of ${cur.progress.habitsDue} check-ins` : "None scheduled"} />
        <Stat label="Pages read" value={cur.pagesRead} hint={n(cur.readingSessions, "session")} />
        <Stat label="Journal entries" value={cur.journalEntries} hint={`${n(cur.journalDays, "day")} written`} />
        <Stat label="Wellness days" value={cur.wellnessDays} hint={`${n(cur.sleepNights, "night")} · ${n(cur.activitySessions, "activity", "activities")}`} />
      </div>

      <Card>
        <CardTitle aside={cur.daysCounted ? `${cur.daysCounted} days counted` : undefined}>Daily progress</CardTitle>
        {cur.daily.length === 0 ? (
          <p className="text-sm text-muted-foreground">No days to show for this month.</p>
        ) : (
          <BarChart
            height={110}
            bars={cur.daily.map((d, i) => ({
              key: d.day,
              label: (i + 1) % 5 === 0 || i === 0 ? String(i + 1) : "",
              value: d.pct,
              highlight: d.day === today,
              title: `${shortDate(d.day)}: ${d.pct === null ? "nothing scheduled" : `${d.pct}% (${d.done} of ${d.total})`}`,
            }))}
          />
        )}
        <p className="mt-3 text-xs text-muted-foreground">Faint ticks are days with nothing scheduled.</p>
      </Card>

      <Card>
        <CardTitle>Compared with {prevLabel}</CardTitle>
        <ul className="divide-y divide-border">
          {(
            [
              ["Completion", cur.progress.pct, prev.progress.pct, "%", " pts"],
              ["Habit check-ins", cur.progress.habitsDone, prev.progress.total > 0 ? prev.progress.habitsDone : null, "", ""],
              ["Pages read", cur.pagesRead, prev.pagesRead, "", ""],
              ["Journal entries", cur.journalEntries, prev.journalEntries, "", ""],
              ["Average sleep", cur.avgSleep, prev.avgSleep, " h", " h"],
              ["Active minutes", cur.activityMinutes, prev.activityMinutes, "", ""],
            ] as const
          ).map(([label, c, p, valueUnit, deltaUnit]) => (
            <li key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="text-sm">{label}</p>
                <Delta current={c} previous={p} unit={deltaUnit} suffix={prevLabel} />
              </div>
              <div className="text-right">
                <p className="text-lg font-light tabular-nums">{c === null ? "–" : `${c}${valueUnit}`}</p>
                <p className="text-xs tabular-nums text-muted-foreground">was {p === null ? "–" : `${p}${valueUnit}`}</p>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function MonthReport({ cur, prev, month }: { cur: MonthSummary; prev: MonthSummary; month: Date }) {
  const label = format(month, "MMMM yyyy");
  const sections = buildReport(cur, prev, label, format(subMonths(month, 1), "MMMM yyyy"));
  const text = [`D-Atlas — Monthly report, ${label}`, "", ...sections.flatMap((s) => [s.title.toUpperCase(), ...s.lines.map((l) => `- ${l}`), ""])].join("\n");

  return (
    <div className="space-y-4">
      <MonthReflection cur={cur} prev={prev} month={month} />
      <article className="surface p-6">
        <p className="eyebrow">Monthly report</p>
        <h2 className="font-display mt-2 text-3xl">{label}</h2>
        <div className="mt-6 space-y-6">
          {sections.map((s) => (
            <section key={s.title}>
              <h3 className="eyebrow mb-2 text-primary">{s.title}</h3>
              <ul className="space-y-1.5">
                {s.lines.map((line) => (
                  <li key={line} className="text-sm leading-relaxed text-foreground/90">
                    {line}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </article>
      <Button
        variant="outline"
        className="w-full"
        onClick={() => {
          navigator.clipboard.writeText(text).then(
            () => toast.success("Report copied"),
            () => toast.error("Couldn't copy the report"),
          );
        }}
      >
        <Copy aria-hidden="true" /> Copy report
      </Button>
      <p className="px-1 text-xs text-muted-foreground">Written from your saved records only. Missing data is reported as missing.</p>
    </div>
  );
}

function MonthReflection({ cur, prev, month }: { cur: MonthSummary; prev: MonthSummary; month: Date }) {
  const label = format(month, "MMMM yyyy");
  const monthKey = format(month, "yyyy-MM");
  const qc = useQueryClient();
  const saved = useReflection(monthKey);
  const journal = useMonthJournal(cur.start, cur.end);
  const lessons = useLessons();
  const write = useServerFn(writeMonthlyReflection);

  const facts =
    journal.data && lessons.data
      ? buildReflectionFacts(cur, prev, label, format(subMonths(month, 1), "MMMM yyyy"), { journal: journal.data, bookLessons: lessons.data })
      : undefined;

  const generate = useMutation({
    mutationFn: async (text: string) => {
      const res = await write({ data: { month: monthKey, label, facts: text } });
      if (!res.ok) throw new Error(res.error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.reflections }),
  });

  const loadError = saved.error ?? journal.error ?? lessons.error;
  const loading = saved.isLoading || journal.isLoading || lessons.isLoading;
  const text = saved.data?.content;

  return (
    <Card>
      <CardTitle aside={saved.data ? `Written ${format(new Date(saved.data.generated_at), "d MMM yyyy")}` : undefined}>Monthly reflection</CardTitle>
      {loadError ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">The reflection couldn't be loaded.</p>
          <Button variant="outline" onClick={() => [saved, journal, lessons].forEach((q) => void q.refetch())}>
            Try again
          </Button>
        </div>
      ) : loading || facts === undefined ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="space-y-4">
          {text ? (
            <div className="animate-rise space-y-3">
              {text.split(/\n\s*\n/).map((para) => (
                <p key={para} className="text-sm leading-relaxed text-foreground/90">
                  {para}
                </p>
              ))}
            </div>
          ) : facts === null ? (
            <p className="text-sm text-muted-foreground">
              {cur.isFuture ? `${label} has not started yet.` : `Nothing was recorded in ${label}, so there is nothing to reflect on.`}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">Get a short written reflection on {label}, based only on the habits, journal, reading and wellness records you saved.</p>
          )}

          {generate.isPending ? (
            <p role="status" className="text-sm text-muted-foreground">
              Writing your reflection… this can take up to a minute.
            </p>
          ) : null}
          {generate.error && !generate.isPending ? (
            <p role="alert" className="text-sm text-destructive">
              {generate.error.message}
            </p>
          ) : null}

          {facts !== null ? (
            <Button variant={text ? "outline" : "default"} className="w-full" disabled={generate.isPending} onClick={() => generate.mutate(facts)}>
              <Sparkles aria-hidden="true" /> {text ? "Write it again" : "Write my reflection"}
            </Button>
          ) : null}
          <p className="text-xs text-muted-foreground">Written by AI from your saved records only. It is saved here until you write it again.</p>
        </div>
      )}
    </Card>
  );
}
