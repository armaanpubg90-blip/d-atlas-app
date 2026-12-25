import { createFileRoute } from "@tanstack/react-router";
import { Activity, HeartPulse, Moon, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { ProgressRing } from "@/components/app/charts";
import { HabitDialog } from "@/components/app/habit-dialog";
import { Card, CheckToggle, ConfirmDelete, Empty, Field, FormDialog, LoadError, LoadingBlocks, PageHeader, Stat } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  useActivities,
  useCompletions,
  useDeleteActivity,
  useDeleteSleep,
  useHabits,
  useSaveActivity,
  useSaveSleep,
  useSleep,
  useToggleCompletion,
  type ActivityLog,
  type SleepLog,
} from "@/lib/data";
import { prettyDate, shiftKey, todayKey } from "@/lib/dates";
import { SLEEP_GOAL_HOURS, sleepSummary, type SleepRange } from "@/lib/stats";
import { cn } from "@/lib/utils";

const TABS = ["sleep", "activity", "habits"] as const;
type Tab = (typeof TABS)[number];
const RANGES = ["day", "week", "month"] as const satisfies readonly SleepRange[];
const RANGE_TITLE: Record<SleepRange, string> = { day: "Last night", week: "7-day average", month: "30-day average" };

export const Route = createFileRoute("/_authenticated/wellness")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab; range?: SleepRange } => {
    const tab = TABS.find((t) => t === s["tab"]);
    const range = RANGES.find((r) => r === s["range"]);
    return { ...(tab && tab !== "sleep" ? { tab } : {}), ...(range && range !== "day" ? { range } : {}) };
  },
  head: () => ({ meta: [{ title: "Wellness — D-Atlas" }, { name: "description", content: "Log sleep, physical activity and exercise sessions, and keep daily wellness habits." }] }),
  component: WellnessPage,
});

/** Hours between bedtime and wake time, across midnight when needed. */
function hoursBetween(bed: string, wake: string): number | null {
  const [bh, bm] = bed.split(":").map(Number);
  const [wh, wm] = wake.split(":").map(Number);
  if (bh === undefined || bm === undefined || wh === undefined || wm === undefined || [bh, bm, wh, wm].some(Number.isNaN)) return null;
  let mins = wh * 60 + wm - (bh * 60 + bm);
  if (mins <= 0) mins += 24 * 60;
  return Math.round((mins / 60) * 4) / 4;
}

function WellnessPage() {
  const { tab = "sleep" } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div>
      <PageHeader eyebrow="Body and rest" title="Wellness" />
      <Tabs value={tab} onValueChange={(v) => void navigate({ to: ".", search: v === "activity" || v === "habits" ? { tab: v } : {}, replace: true })}>
        <TabsList className="mb-4 grid w-full grid-cols-3">
          <TabsTrigger value="sleep">Sleep</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="habits">Habits</TabsTrigger>
        </TabsList>
        <TabsContent value="sleep">
          <SleepTab />
        </TabsContent>
        <TabsContent value="activity">
          <ActivityTab />
        </TabsContent>
        <TabsContent value="habits">
          <WellnessHabits />
        </TabsContent>
      </Tabs>
      <p className="mt-6 px-1 text-xs text-muted-foreground">Everything here is entered by hand. Nothing is synced from a watch or phone.</p>
    </div>
  );
}

function SleepTab() {
  const { range = "day" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const sleep = useSleep();
  const save = useSaveSleep();
  const remove = useDeleteSleep();
  const today = todayKey();
  const blank = () => ({ sleep_date: today, hours: "", bedtime: "", wake_time: "", quality: "none", note: "" });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SleepLog | null>(null);
  const [form, setForm] = useState(blank);
  const [deleting, setDeleting] = useState<SleepLog | null>(null);

  const openForm = (row: SleepLog | null) => {
    setEditing(row);
    setForm(
      row
        ? { sleep_date: row.sleep_date, hours: String(Number(row.hours)), bedtime: row.bedtime?.slice(0, 5) ?? "", wake_time: row.wake_time?.slice(0, 5) ?? "", quality: row.quality ? String(row.quality) : "none", note: row.note }
        : blank(),
    );
    setOpen(true);
  };
  const setTimes = (bedtime: string, wake_time: string) =>
    setForm((f) => {
      const auto = bedtime && wake_time ? hoursBetween(bedtime, wake_time) : null;
      return { ...f, bedtime, wake_time, ...(auto !== null ? { hours: String(auto) } : {}) };
    });

  const rows = sleep.data ?? [];
  const hours = Number(form.hours);
  const valid = form.hours !== "" && hours > 0 && hours <= 24;

  if (sleep.error) return <LoadError error={sleep.error} onRetry={() => void sleep.refetch()} />;
  if (sleep.isLoading) return <LoadingBlocks />;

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
    <div className="space-y-4">
      <Card>
        <div className="mb-6 grid grid-cols-3 gap-1 rounded-full border border-border p-1" role="group" aria-label="Sleep period">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={range === r}
              onClick={() => void navigate({ to: ".", search: r === "day" ? {} : { range: r }, replace: true })}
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
            size={184}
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
        <Button className="mt-5 w-full" onClick={() => openForm(lastNight)}>
          {lastNight ? <Pencil aria-hidden="true" /> : <Moon aria-hidden="true" />} {lastNight ? "Edit last night" : "Log last night"}
        </Button>
      </Card>
      <Button className="w-full" variant="secondary" onClick={() => openForm(null)}>
        <Plus aria-hidden="true" /> Log another night
      </Button>
      <Card className="p-0">
        {rows.length === 0 ? (
          <Empty icon={Moon} title="No sleep logged" text="Record last night to start seeing your sleep pattern." />
        ) : (
          <ul className="divide-y divide-border">
            {rows.slice(0, 60).map((r) => (
              <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-sm">
                    <span className="tabular-nums font-medium">{Number(r.hours)} h</span>
                    {r.quality ? <span className="text-muted-foreground"> · quality {r.quality}/5</span> : null}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {prettyDate(r.sleep_date)}
                    {r.bedtime && r.wake_time ? ` · ${r.bedtime.slice(0, 5)} to ${r.wake_time.slice(0, 5)}` : ""}
                  </p>
                  {r.note ? <p className="mt-1 truncate text-xs text-muted-foreground">{r.note}</p> : null}
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit sleep for ${prettyDate(r.sleep_date)}`} onClick={() => openForm(r)}>
                    <Pencil className="text-muted-foreground" aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete sleep for ${prettyDate(r.sleep_date)}`} onClick={() => setDeleting(r)}>
                    <Trash2 className="text-muted-foreground" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title={editing ? "Edit sleep" : "Log sleep"}
        description="Use the date you woke up."
        submitting={save.isPending}
        onSubmit={() => {
          if (!valid) return;
          save.mutate(
            {
              ...(editing ? { id: editing.id } : {}),
              sleep_date: form.sleep_date,
              hours,
              bedtime: form.bedtime || null,
              wake_time: form.wake_time || null,
              quality: form.quality === "none" ? null : Number(form.quality),
              note: form.note.trim(),
            },
            { onSuccess: () => setOpen(false) },
          );
        }}
      >
        <Field label="Date" htmlFor="s-date">
          <Input id="s-date" type="date" required max={today} value={form.sleep_date} onChange={(e) => setForm((f) => ({ ...f, sleep_date: e.target.value }))} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Went to bed" htmlFor="s-bed">
            <Input id="s-bed" type="time" value={form.bedtime} onChange={(e) => setTimes(e.target.value, form.wake_time)} />
          </Field>
          <Field label="Woke up" htmlFor="s-wake">
            <Input id="s-wake" type="time" value={form.wake_time} onChange={(e) => setTimes(form.bedtime, e.target.value)} />
          </Field>
        </div>
        <Field label="Hours slept" htmlFor="s-hours" hint="Filled in from the times above, or type it yourself.">
          <Input id="s-hours" type="number" inputMode="decimal" required min={0.25} max={24} step={0.25} value={form.hours} onChange={(e) => setForm((f) => ({ ...f, hours: e.target.value }))} />
        </Field>
        <Field label="Quality" htmlFor="s-quality">
          <Select value={form.quality} onValueChange={(v) => setForm((f) => ({ ...f, quality: v }))}>
            <SelectTrigger id="s-quality">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Not rated</SelectItem>
              <SelectItem value="1">1 · Very poor</SelectItem>
              <SelectItem value="2">2 · Poor</SelectItem>
              <SelectItem value="3">3 · Okay</SelectItem>
              <SelectItem value="4">4 · Good</SelectItem>
              <SelectItem value="5">5 · Excellent</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label="Note (optional)" htmlFor="s-note">
          <Textarea id="s-note" rows={2} maxLength={300} value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
        </Field>
      </FormDialog>

      <ConfirmDelete
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this sleep record?"
        text="It will be removed from your history and averages."
        onConfirm={() => {
          if (deleting) remove.mutate(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}

function ActivityTab() {
  const acts = useActivities();
  const save = useSaveActivity();
  const remove = useDeleteActivity();
  const today = todayKey();
  const blank = () => ({ activity_date: today, kind: "exercise", activity_type: "", duration: "", intensity: "moderate", steps: "", distance: "", note: "" });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ActivityLog | null>(null);
  const [form, setForm] = useState(blank);
  const [deleting, setDeleting] = useState<ActivityLog | null>(null);

  const openForm = (row: ActivityLog | null) => {
    setEditing(row);
    setForm(
      row
        ? {
            activity_date: row.activity_date,
            kind: row.kind,
            activity_type: row.activity_type,
            duration: String(row.duration_minutes),
            intensity: row.intensity ?? "moderate",
            steps: row.steps === null ? "" : String(row.steps),
            distance: row.distance_km === null ? "" : String(Number(row.distance_km)),
            note: row.note,
          }
        : blank(),
    );
    setOpen(true);
  };
  const set = (key: keyof ReturnType<typeof blank>) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  if (acts.error) return <LoadError error={acts.error} onRetry={() => void acts.refetch()} />;
  if (acts.isLoading) return <LoadingBlocks />;

  const rows = acts.data ?? [];
  const week = rows.filter((r) => r.activity_date > shiftKey(today, -7));
  const minutes = Number(form.duration);
  const valid = form.activity_type.trim() !== "" && form.duration !== "" && minutes >= 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Active minutes" value={week.reduce((a, r) => a + r.duration_minutes, 0)} hint="Last 7 days" />
        <Stat label="Exercise sessions" value={week.filter((r) => r.kind === "exercise").length} hint="Last 7 days" />
      </div>
      <Button className="w-full" variant="secondary" onClick={() => openForm(null)}>
        <Plus aria-hidden="true" /> Log activity
      </Button>
      <Card className="p-0">
        {rows.length === 0 ? (
          <Empty icon={Activity} title="No activity logged" text="Record a walk, a workout or any movement to track it here." />
        ) : (
          <ul className="divide-y divide-border">
            {rows.slice(0, 60).map((r) => (
              <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm">
                    <span className="font-medium">{r.activity_type}</span>
                    <span className="text-muted-foreground"> · {r.duration_minutes} min</span>
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {prettyDate(r.activity_date)} · {r.kind === "exercise" ? "Exercise session" : "Physical activity"}
                    {r.intensity ? ` · ${r.intensity}` : ""}
                    {r.steps !== null ? ` · ${r.steps.toLocaleString()} steps` : ""}
                    {r.distance_km !== null ? ` · ${Number(r.distance_km)} km` : ""}
                  </p>
                  {r.note ? <p className="mt-1 truncate text-xs text-muted-foreground">{r.note}</p> : null}
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${r.activity_type}`} onClick={() => openForm(r)}>
                    <Pencil className="text-muted-foreground" aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete ${r.activity_type}`} onClick={() => setDeleting(r)}>
                    <Trash2 className="text-muted-foreground" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title={editing ? "Edit activity" : "Log activity"}
        description="An exercise session is a planned workout. Physical activity is everyday movement such as walking."
        submitting={save.isPending}
        onSubmit={() => {
          if (!valid) return;
          save.mutate(
            {
              ...(editing ? { id: editing.id } : {}),
              activity_date: form.activity_date,
              kind: form.kind,
              activity_type: form.activity_type.trim(),
              duration_minutes: Math.round(minutes),
              intensity: form.intensity,
              steps: form.steps === "" ? null : Math.round(Number(form.steps)),
              distance_km: form.distance === "" ? null : Number(form.distance),
              note: form.note.trim(),
            },
            { onSuccess: () => setOpen(false) },
          );
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" htmlFor="a-date">
            <Input id="a-date" type="date" required max={today} value={form.activity_date} onChange={set("activity_date")} />
          </Field>
          <Field label="Kind" htmlFor="a-kind">
            <Select value={form.kind} onValueChange={(v) => setForm((f) => ({ ...f, kind: v }))}>
              <SelectTrigger id="a-kind">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="exercise">Exercise session</SelectItem>
                <SelectItem value="activity">Physical activity</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
        <Field label="What did you do?" htmlFor="a-type">
          <Input id="a-type" required maxLength={60} value={form.activity_type} onChange={set("activity_type")} placeholder="e.g. Running, Gym, Walk" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Minutes" htmlFor="a-min">
            <Input id="a-min" type="number" inputMode="numeric" required min={0} max={1440} value={form.duration} onChange={set("duration")} />
          </Field>
          <Field label="Intensity" htmlFor="a-int">
            <Select value={form.intensity} onValueChange={(v) => setForm((f) => ({ ...f, intensity: v }))}>
              <SelectTrigger id="a-int">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="moderate">Moderate</SelectItem>
                <SelectItem value="hard">Hard</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Steps (optional)" htmlFor="a-steps">
            <Input id="a-steps" type="number" inputMode="numeric" min={0} value={form.steps} onChange={set("steps")} />
          </Field>
          <Field label="Distance km (optional)" htmlFor="a-dist">
            <Input id="a-dist" type="number" inputMode="decimal" min={0} step={0.01} value={form.distance} onChange={set("distance")} />
          </Field>
        </div>
        <Field label="Note (optional)" htmlFor="a-note">
          <Textarea id="a-note" rows={2} maxLength={300} value={form.note} onChange={set("note")} />
        </Field>
      </FormDialog>

      <ConfirmDelete
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this activity?"
        text="It will be removed from your history and totals."
        onConfirm={() => {
          if (deleting) remove.mutate(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}

function WellnessHabits() {
  const habits = useHabits();
  const completions = useCompletions();
  const toggle = useToggleCompletion();
  const [open, setOpen] = useState(false);
  const today = todayKey();

  if (habits.error) return <LoadError error={habits.error} onRetry={() => void habits.refetch()} />;
  if (habits.isLoading || completions.isLoading) return <LoadingBlocks />;

  const list = (habits.data ?? []).filter((h) => h.category === "wellness");
  const doneToday = new Set((completions.data ?? []).filter((c) => c.completed_on === today).map((c) => c.habit_id));

  return (
    <div className="space-y-4">
      <Card className="p-0">
        {list.length === 0 ? (
          <Empty icon={HeartPulse} title="No wellness habits" text="Add daily habits such as drinking water, stretching or sleeping on time." />
        ) : (
          <ul className="divide-y divide-border">
            {list.map((h) => {
              const done = doneToday.has(h.id);
              return (
                <li key={h.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 p-4">
                  <CheckToggle checked={done} label={`${h.name}, ${done ? "completed" : "not completed"} today`} onChange={(next) => toggle.mutate({ habitId: h.id, day: today, done: next })} />
                  <span className={`truncate text-sm ${done ? "text-muted-foreground line-through decoration-border" : ""}`}>{h.name}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Button className="w-full" variant="secondary" onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" /> Add wellness habit
      </Button>
      <p className="px-1 text-xs text-muted-foreground">These also appear in Habits, where you can see their history or edit them.</p>
      <HabitDialog open={open} onOpenChange={setOpen} defaultCategory="wellness" />
    </div>
  );
}
