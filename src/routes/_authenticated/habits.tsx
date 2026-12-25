import { createFileRoute } from "@tanstack/react-router";
import { addMonths, endOfMonth, format, getDay, startOfMonth, startOfWeek } from "date-fns";
import { ChevronLeft, ChevronRight, Flame, ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { ProgressBar } from "@/components/app/charts";
import { categoryLabel, HabitDialog } from "@/components/app/habit-dialog";
import { Card, CardTitle, CheckToggle, ConfirmDelete, Empty, LoadError, LoadingBlocks, PageHeader, Stat } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDataset, useDeleteHabit, useHabits, useToggleCompletion, type Habit } from "@/lib/data";
import { fromKey, keysBetween, shiftKey, todayKey, toKey } from "@/lib/dates";
import { bestHabitStreak, habitRate, habitStreak, isDone, rangeProgress, type Index } from "@/lib/stats";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/habits")({
  head: () => ({ meta: [{ title: "Habits — D-Atlas" }, { name: "description", content: "Create habits, check them off daily and review streaks and consistency." }] }),
  component: HabitsPage,
});

function HabitsPage() {
  const habits = useHabits();
  const { index, isLoading, error, refetch } = useDataset();
  const toggle = useToggleCompletion();
  const remove = useDeleteHabit();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Habit | null>(null);

  const today = todayKey();
  const last7 = keysBetween(shiftKey(today, -6), today);
  const detail = habits.data?.find((h) => h.id === detailId) ?? null;

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Daily discipline"
        title="Habits"
        action={
          <Button onClick={openNew} size="sm" className="rounded-full">
            <Plus aria-hidden="true" /> New habit
          </Button>
        }
      />

      {error ? (
        <LoadError error={error} onRetry={refetch} />
      ) : isLoading || !index || !habits.data ? (
        <LoadingBlocks />
      ) : habits.data.length === 0 ? (
        <Card>
          <Empty icon={ListChecks} title="No habits yet" text="Start with one small thing you can do every day." action={<Button onClick={openNew}>Create your first habit</Button>} />
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <ConsistencyStat label="Last 7 days" index={index} start={shiftKey(today, -6)} today={today} />
            <ConsistencyStat label="Last 30 days" index={index} start={shiftKey(today, -29)} today={today} />
          </div>

          <Card className="p-0">
            <ul className="divide-y divide-border">
              {habits.data.map((h) => {
                const done = isDone(index, h.id, today);
                const streak = habitStreak(index, h.id, today);
                return (
                  <li key={h.id} className="p-4">
                    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                      <CheckToggle checked={done} label={`${h.name}, ${done ? "completed" : "not completed"} today`} onChange={(next) => toggle.mutate({ habitId: h.id, day: today, done: next })} />
                      <button type="button" className="min-w-0 text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-md" onClick={() => setDetailId(h.id)} aria-label={`Open history for ${h.name}`}>
                        <p className="truncate text-sm font-medium">{h.name}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">{categoryLabel(h.category)}</p>
                      </button>
                      <span className="flex shrink-0 items-center gap-1 text-xs tabular-nums text-muted-foreground" title="Current streak">
                        <Flame className={cn("size-3.5", streak > 0 ? "text-primary" : "")} strokeWidth={1.5} aria-hidden="true" />
                        {streak}
                        <span className="sr-only"> day streak</span>
                      </span>
                    </div>
                    <div className="mt-3 flex gap-1.5 pl-10" aria-label="Last 7 days">
                      {last7.map((day) => {
                        const d = isDone(index, h.id, day);
                        return (
                          <button
                            key={day}
                            type="button"
                            role="checkbox"
                            aria-checked={d}
                            aria-label={`${h.name} on ${format(fromKey(day), "EEEE d MMMM")}`}
                            onClick={() => toggle.mutate({ habitId: h.id, day, done: !d })}
                            className={cn(
                              "flex h-9 min-w-0 flex-1 flex-col items-center justify-center rounded-md border text-[10px] leading-none transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                              d ? "border-primary/40 bg-primary/15 text-primary" : "border-border text-muted-foreground hover:border-input",
                              day === today ? "ring-1 ring-border" : "",
                            )}
                          >
                            <span>{format(fromKey(day), "EEEEE")}</span>
                            <span className="mt-1 tabular-nums">{format(fromKey(day), "d")}</span>
                          </button>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
          <p className="px-1 text-xs text-muted-foreground">Tap a habit's name to see its full history, edit it or delete it.</p>
        </div>
      )}

      <HabitDialog open={formOpen} onOpenChange={setFormOpen} habit={editing} />

      {detail && index ? (
        <HabitDetail
          habit={detail}
          index={index}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            setEditing(detail);
            setDetailId(null);
            setFormOpen(true);
          }}
          onDelete={() => {
            setDeleting(detail);
            setDetailId(null);
          }}
        />
      ) : null}

      <ConfirmDelete
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete "${deleting?.name ?? ""}"?`}
        text="This removes the habit and all of its completion records. It can't be undone."
        onConfirm={() => {
          if (deleting) remove.mutate(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}

function ConsistencyStat({ label, index, start, today }: { label: string; index: Index; start: string; today: string }) {
  const p = rangeProgress({ ...index, tasksByDate: new Map() }, start, today, today);
  return <Stat label={label} value={p.pct === null ? "–" : `${p.pct}%`} hint={p.habitsDue === 0 ? "No habits scheduled" : `${p.habitsDone} of ${p.habitsDue} check-ins`} />;
}

function HabitDetail({ habit, index, onClose, onEdit, onDelete }: { habit: Habit; index: Index; onClose: () => void; onEdit: () => void; onDelete: () => void }) {
  const toggle = useToggleCompletion();
  const today = todayKey();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const start = toKey(month);
  const end = toKey(endOfMonth(month));
  const days = keysBetween(start, end);
  const lead = (getDay(month) + 6) % 7;
  const weekStart = toKey(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const week = habitRate(index, habit, weekStart, today, today);
  const thisMonth = habitRate(index, habit, start, end, today);
  const canGoNext = toKey(addMonths(month, 1)) <= today;
  const firstDay = index.habitStart.get(habit.id);
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => {
    if (!picked) return;
    const t = window.setTimeout(() => setPicked(null), 3000);
    return () => window.clearTimeout(t);
  }, [picked]);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">{habit.name}</DialogTitle>
          <DialogDescription>{habit.description || `${categoryLabel(habit.category)} habit, started ${format(new Date(habit.created_at), "d MMM yyyy")}.`}</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-2">
          <Stat label="Streak" value={habitStreak(index, habit.id, today)} hint="days" />
          <Stat label="Best" value={bestHabitStreak(index, habit.id)} hint="days" />
          <Stat label="This week" value={week.pct === null ? "–" : `${week.pct}%`} hint={`${week.done}/${week.due}`} />
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <Button variant="ghost" size="icon-sm" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
              <ChevronLeft aria-hidden="true" />
            </Button>
            <p className="text-sm font-medium" aria-live="polite">
              {format(month, "MMMM yyyy")}
            </p>
            <Button variant="ghost" size="icon-sm" aria-label="Next month" disabled={!canGoNext} onClick={() => setMonth(addMonths(month, 1))}>
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <span key={i} className="pb-1 text-[10px] text-muted-foreground" aria-hidden="true">
                {d}
              </span>
            ))}
            {Array.from({ length: lead }, (_, i) => (
              <span key={`lead-${i}`} />
            ))}
            {days.map((day) => {
              const done = isDone(index, habit.id, day);
              const future = day > today;
              const tracked = !future && (done || firstDay === undefined || day >= firstDay);
              return (
                <button
                  key={day}
                  type="button"
                  role="checkbox"
                  aria-checked={done}
                  aria-label={format(fromKey(day), "EEEE d MMMM")}
                  disabled={future}
                  onClick={() => {
                    setPicked(day);
                    toggle.mutate({ habitId: habit.id, day, done: !done });
                  }}
                  className="group flex aspect-square items-center justify-center rounded-full focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className={cn("flex size-7 items-center justify-center rounded-full transition-transform duration-200 group-active:scale-90", day === today ? "ring-1 ring-primary/70" : "")}>
                    <span
                      className={cn(
                        "rounded-full transition-all duration-300",
                        done ? "size-4 bg-primary" : tracked ? "size-4 border border-muted-foreground/60" : "size-1.5 bg-muted-foreground/30",
                      )}
                    />
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 h-4 text-center text-xs tabular-nums text-foreground" aria-live="polite">
            {picked ? `${format(fromKey(picked), "EEE d MMMM")} · ${isDone(index, habit.id, picked) ? "Done" : "Not done"}` : ""}
          </p>
          <div className="mt-2 flex items-center justify-center gap-4 text-[11px] text-muted-foreground" aria-hidden="true">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-primary" /> Done</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full border border-muted-foreground/60" /> Missed</span>
            <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-muted-foreground/30" /> Not counted</span>
          </div>
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
              <span>{format(month, "MMMM")} consistency</span>
              <span className="tabular-nums">{thisMonth.pct === null ? "Not tracked this month" : `${thisMonth.done} of ${thisMonth.due} days · ${thisMonth.pct}%`}</span>
            </div>
            <ProgressBar value={thisMonth.pct} />
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Tap any dot up to today to mark it done or not done.</p>
        </div>

        <div className="flex gap-2 border-t border-border pt-4">
          <Button variant="outline" className="flex-1" onClick={onEdit}>
            <Pencil aria-hidden="true" /> Edit
          </Button>
          <Button variant="outline" className="flex-1 text-destructive hover:text-destructive" onClick={onDelete}>
            <Trash2 aria-hidden="true" /> Delete
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
