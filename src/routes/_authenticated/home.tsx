import { createFileRoute, Link } from "@tanstack/react-router";
import { format, startOfWeek } from "date-fns";
import { BookOpen, ChevronRight, Flame, HeartPulse, LineChart, ListChecks, Moon, NotebookPen, Pencil, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { BarChart, ProgressRing } from "@/components/app/charts";
import { RewardSummary } from "@/components/app/rewards";
import { SleepCircle, SLEEP_RANGES } from "@/components/app/sleep-circle";
import { Card, CardTitle, CheckToggle, Empty, LoadError, LoadingBlocks } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAddTask, useDataset, useDeleteTask, useHabits, useProfile, useRewards, useSleep, useTasks, useToggleCompletion, useToggleTask, useUpdateProfile, type Profile } from "@/lib/data";
import { fromKey, keysBetween, shiftKey, shortDate, todayKey, toKey } from "@/lib/dates";
import { pickNextQuote, quoteById, type Quote } from "@/lib/quotes";
import { ringStyle } from "@/lib/rewards";
import { dayProgress, isDone, overallStreak, type SleepRange } from "@/lib/stats";

export const Route = createFileRoute("/_authenticated/home")({
  validateSearch: (s: Record<string, unknown>): { sleep?: SleepRange } => {
    const range = SLEEP_RANGES.find((r) => r === s["sleep"]);
    return range && range !== "day" ? { sleep: range } : {};
  },
  head: () => ({ meta: [{ title: "Home — D-Atlas" }, { name: "description", content: "Your day at a glance: habits, tasks, streak and weekly progress." }] }),
  component: HomePage,
});

const SESSION_KEY = "lifeos-quote-session";

/** A new quote for each sign-in or app launch; the same one while the app stays open. */
function useSessionQuote(profile: Profile | undefined): Quote | null {
  const update = useUpdateProfile();
  const started = useRef(false);
  const [quote, setQuote] = useState<Quote | null>(null);

  useEffect(() => {
    if (!profile || started.current) return;
    started.current = true;
    const current = quoteById(profile.current_quote_id);
    if (current && window.sessionStorage.getItem(SESSION_KEY) === profile.id) {
      setQuote(current);
      return;
    }
    const next = pickNextQuote(profile.seen_quote_ids, profile.current_quote_id);
    window.sessionStorage.setItem(SESSION_KEY, profile.id);
    setQuote(next.quote);
    update.mutate({ id: profile.id, current_quote_id: next.quote.id, seen_quote_ids: next.seen });
  }, [profile, update]);

  return quote;
}

const greeting = (hour: number) => (hour < 5 ? "Still up" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening");

const QUICK = [
  { to: "/habits", label: "Habits", icon: ListChecks },
  { to: "/journal", label: "Journal", icon: NotebookPen },
  { to: "/wellness", label: "Wellness", icon: HeartPulse },
  { to: "/reading", label: "Reading", icon: BookOpen },
  { to: "/growth", label: "Growth", icon: LineChart },
] as const;

function HomePage() {
  const { user } = Route.useRouteContext();
  const { sleep: sleepRange = "day" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const sleep = useSleep();
  const profile = useProfile();
  const { index, isLoading, error, refetch } = useDataset();
  const habits = useHabits();
  const tasks = useTasks();
  const toggle = useToggleCompletion();
  const rewards = useRewards();
  const addTask = useAddTask();
  const toggleTask = useToggleTask();
  const deleteTask = useDeleteTask();
  const quote = useSessionQuote(profile.data);
  const [taskTitle, setTaskTitle] = useState("");

  const today = todayKey();
  const now = new Date();
  const name = profile.data?.display_name.trim() || user.email.split("@")[0] || "there";

  if (error) return <LoadError error={error} onRetry={refetch} />;

  const progress = index ? dayProgress(index, today) : null;
  const streak = index ? overallStreak(index, today) : 0;
  const todayTasks = (tasks.data ?? []).filter((t) => t.due_on === today);
  const overdue = (tasks.data ?? []).filter((t) => t.due_on < today && t.completed_at === null);
  const completedTasks = todayTasks.filter((t) => t.completed_at !== null).length;
  const pendingTasks = todayTasks.length - completedTasks + overdue.length;
  const loggedLastNight = (sleep.data ?? []).some((r) => r.sleep_date === today);
  const weekStart = toKey(startOfWeek(now, { weekStartsOn: 1 }));
  const week = keysBetween(weekStart, shiftKey(weekStart, 6));

  return (
    <div className="space-y-4">
      <header className="mb-2">
        <p className="eyebrow">{format(now, "EEEE, d MMMM yyyy")}</p>
        <h1 className="font-display mt-2 text-4xl leading-tight">
          {greeting(now.getHours())}, <span className="italic text-primary">{name}</span>
        </h1>
      </header>

      <figure className="surface min-h-28 px-5 py-6" aria-live="polite">
        {quote ? (
          <div key={quote.id} className="animate-quote">
            <blockquote className="font-display text-2xl leading-snug text-foreground">“{quote.text}”</blockquote>
            <figcaption className="eyebrow mt-4">{quote.author}</figcaption>
          </div>
        ) : null}
      </figure>

      {isLoading || !index || !progress ? (
        <LoadingBlocks rows={4} />
      ) : (
        <>
          <Card>
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5">
              <ProgressRing value={progress.pct} label="Today's progress" variant={rewards.data ? ringStyle(rewards.data) : undefined} />
              <div className="min-w-0 space-y-3">
                <div>
                  <p className="eyebrow">Today</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {progress.total === 0 ? "Nothing scheduled yet. Add a habit or a task to begin." : `${progress.done} of ${progress.total} done`}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Flame className="size-4 shrink-0 text-primary" strokeWidth={1.5} aria-hidden="true" />
                  <span className="tabular-nums">{streak}</span>
                  <span className="text-muted-foreground">day streak</span>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    <span className="tabular-nums text-foreground">{completedTasks}</span> tasks done
                  </span>
                  <span>
                    <span className="tabular-nums text-foreground">{pendingTasks}</span> pending
                  </span>
                </div>
              </div>
            </div>
          </Card>

          <RewardSummary />

          <Card>
            <CardTitle
              aside={
                <Link to="/wellness" className="inline-flex min-h-6 items-center gap-0.5 hover:text-foreground">
                  Sleep log <ChevronRight className="size-3" aria-hidden="true" />
                </Link>
              }
            >
              Sleep
            </CardTitle>
            <SleepCircle
              rows={sleep.data ?? []}
              today={today}
              range={sleepRange}
              size={168}
              onRange={(r) => void navigate({ to: ".", search: r === "day" ? {} : { sleep: r }, replace: true, resetScroll: false })}
            />
            <Button asChild variant="outline" className="mt-5 w-full">
              <Link to="/wellness" search={{ log: true }}>
                {loggedLastNight ? <Pencil aria-hidden="true" /> : <Moon aria-hidden="true" />} {loggedLastNight ? "Edit last night" : "Log last night"}
              </Link>
            </Button>
          </Card>

          <Card>
            <CardTitle
              aside={
                <Link to="/habits" className="inline-flex items-center gap-0.5 hover:text-foreground">
                  Manage <ChevronRight className="size-3" aria-hidden="true" />
                </Link>
              }
            >
              Today's habits
            </CardTitle>
            {(habits.data ?? []).length === 0 ? (
              <Empty
                icon={ListChecks}
                title="No habits yet"
                text="Create your first habit to start building a streak."
                action={
                  <Button asChild variant="outline" size="sm">
                    <Link to="/habits">Add a habit</Link>
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-border">
                {(habits.data ?? []).map((h) => {
                  const done = isDone(index, h.id, today);
                  return (
                    <li key={h.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <CheckToggle checked={done} label={`${h.name}, ${done ? "completed" : "not completed"} today`} onChange={(next) => toggle.mutate({ habitId: h.id, day: today, done: next })} />
                      <span className={`truncate text-sm transition-colors ${done ? "text-muted-foreground line-through decoration-border" : "text-foreground"}`}>{h.name}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardTitle aside={`${completedTasks} done · ${pendingTasks} pending`}>Tasks</CardTitle>
            <form
              className="mb-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const title = taskTitle.trim();
                if (!title) return;
                addTask.mutate({ title, due_on: today }, { onSuccess: () => setTaskTitle("") });
              }}
            >
              <Input aria-label="New task for today" value={taskTitle} maxLength={140} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Add a task for today" />
              <Button type="submit" size="icon" variant="secondary" aria-label="Add task" disabled={addTask.isPending || taskTitle.trim() === ""}>
                <Plus aria-hidden="true" />
              </Button>
            </form>
            {todayTasks.length + overdue.length === 0 ? (
              <p className="py-3 text-sm text-muted-foreground">No tasks for today.</p>
            ) : (
              <ul className="divide-y divide-border">
                {[...overdue, ...todayTasks].map((t) => {
                  const done = t.completed_at !== null;
                  return (
                    <li key={t.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2.5">
                      <CheckToggle size="sm" checked={done} label={`${t.title}, ${done ? "done" : "pending"}`} onChange={(next) => toggleTask.mutate({ id: t.id, done: next })} />
                      <div className="min-w-0">
                        <p className={`truncate text-sm ${done ? "text-muted-foreground line-through decoration-border" : ""}`}>{t.title}</p>
                        {t.due_on < today ? <p className="text-xs text-muted-foreground">From {shortDate(t.due_on)}</p> : null}
                      </div>
                      <Button variant="ghost" size="icon-sm" aria-label={`Delete task ${t.title}`} onClick={() => deleteTask.mutate(t.id)}>
                        <X className="text-muted-foreground" aria-hidden="true" />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardTitle
              aside={
                <Link to="/growth" className="inline-flex items-center gap-0.5 hover:text-foreground">
                  Details <ChevronRight className="size-3" aria-hidden="true" />
                </Link>
              }
            >
              This week
            </CardTitle>
            <BarChart
              height={84}
              bars={week.map((day) => {
                const p = day > today ? null : dayProgress(index, day);
                const label = format(fromKey(day), "EEEEE");
                return {
                  key: day,
                  label,
                  value: p?.pct ?? null,
                  highlight: day === today,
                  title: `${shortDate(day)}: ${day > today ? "upcoming" : p?.pct == null ? "nothing scheduled" : `${p.pct}%`}`,
                };
              })}
            />
          </Card>
        </>
      )}

      <nav aria-label="Quick navigation" className="grid grid-cols-5 gap-2">
        {QUICK.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="surface flex flex-col items-center gap-2 px-1 py-4 text-[11px] text-muted-foreground transition-colors hover:text-foreground active:scale-95">
            <Icon className="size-5 text-primary" strokeWidth={1.5} aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
