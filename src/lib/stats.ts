import { endOfMonth, startOfMonth, subMonths } from "date-fns";
import { keysBetween, shiftKey, toKey } from "./dates";

export interface HabitLike {
  id: string;
  name: string;
  created_at: string;
}
export interface CompletionLike {
  habit_id: string;
  completed_on: string;
}
export interface TaskLike {
  due_on: string;
  completed_at: string | null;
}
export interface SleepLike {
  sleep_date: string;
  hours: number;
  quality: number | null;
}
export interface ActivityLike {
  activity_date: string;
  kind: string;
  duration_minutes: number;
}
export interface SessionLike {
  book_id: string;
  session_date: string;
  pages_read: number;
  minutes: number | null;
}
export interface LessonLike {
  created_at: string;
}

export interface Dataset {
  habits: HabitLike[];
  completions: CompletionLike[];
  tasks: TaskLike[];
  journalDates: string[];
  sleep: SleepLike[];
  activities: ActivityLike[];
  sessions: SessionLike[];
  lessons: LessonLike[];
}

export interface Index {
  habits: HabitLike[];
  byDate: Map<string, Set<string>>;
  byHabit: Map<string, Set<string>>;
  /** First day a habit counts: the day it was created, or its earliest record if that is older. */
  habitStart: Map<string, string>;
  tasksByDate: Map<string, TaskLike[]>;
}

export interface Progress {
  done: number;
  total: number;
  /** null when nothing was scheduled, so no percentage can honestly be shown. */
  pct: number | null;
  habitsDone: number;
  habitsDue: number;
  tasksDone: number;
  tasksTotal: number;
}

const pct = (done: number, total: number): number | null =>
  total > 0 ? Math.round((done / total) * 100) : null;

function push<K, V>(map: Map<K, Set<V>>, key: K, value: V) {
  const set = map.get(key);
  if (set) set.add(value);
  else map.set(key, new Set([value]));
}

export function buildIndex(ds: Pick<Dataset, "habits" | "completions" | "tasks">): Index {
  const byDate = new Map<string, Set<string>>();
  const byHabit = new Map<string, Set<string>>();
  const habitStart = new Map<string, string>();
  const ids = new Set(ds.habits.map((h) => h.id));
  for (const h of ds.habits) habitStart.set(h.id, toKey(new Date(h.created_at)));
  for (const c of ds.completions) {
    if (!ids.has(c.habit_id)) continue;
    push(byDate, c.completed_on, c.habit_id);
    push(byHabit, c.habit_id, c.completed_on);
    const start = habitStart.get(c.habit_id);
    if (start === undefined || c.completed_on < start) habitStart.set(c.habit_id, c.completed_on);
  }
  const tasksByDate = new Map<string, TaskLike[]>();
  for (const t of ds.tasks) {
    const list = tasksByDate.get(t.due_on);
    if (list) list.push(t);
    else tasksByDate.set(t.due_on, [t]);
  }
  return { habits: ds.habits, byDate, byHabit, habitStart, tasksByDate };
}

export const isDone = (idx: Index, habitId: string, day: string): boolean =>
  idx.byHabit.get(habitId)?.has(day) ?? false;

const isDue = (idx: Index, habitId: string, day: string): boolean => {
  const start = idx.habitStart.get(habitId);
  return start !== undefined && day >= start;
};

export function dayProgress(idx: Index, day: string): Progress {
  let habitsDue = 0;
  let habitsDone = 0;
  for (const h of idx.habits) {
    if (!isDue(idx, h.id, day)) continue;
    habitsDue += 1;
    if (isDone(idx, h.id, day)) habitsDone += 1;
  }
  const tasks = idx.tasksByDate.get(day) ?? [];
  const tasksDone = tasks.filter((t) => t.completed_at !== null).length;
  const done = habitsDone + tasksDone;
  const total = habitsDue + tasks.length;
  return { done, total, pct: pct(done, total), habitsDone, habitsDue, tasksDone, tasksTotal: tasks.length };
}

/** Progress over a range of days. Days after `today` are never counted. */
export function rangeProgress(idx: Index, start: string, end: string, today: string): Progress {
  const acc: Progress = { done: 0, total: 0, pct: null, habitsDone: 0, habitsDue: 0, tasksDone: 0, tasksTotal: 0 };
  for (const day of keysBetween(start, end < today ? end : today)) {
    const p = dayProgress(idx, day);
    acc.done += p.done;
    acc.total += p.total;
    acc.habitsDone += p.habitsDone;
    acc.habitsDue += p.habitsDue;
    acc.tasksDone += p.tasksDone;
    acc.tasksTotal += p.tasksTotal;
  }
  acc.pct = pct(acc.done, acc.total);
  return acc;
}

export interface HabitRate {
  id: string;
  name: string;
  done: number;
  due: number;
  pct: number | null;
}

export function habitRate(idx: Index, habit: HabitLike, start: string, end: string, today: string): HabitRate {
  let done = 0;
  let due = 0;
  for (const day of keysBetween(start, end < today ? end : today)) {
    if (!isDue(idx, habit.id, day)) continue;
    due += 1;
    if (isDone(idx, habit.id, day)) done += 1;
  }
  return { id: habit.id, name: habit.name, done, due, pct: pct(done, due) };
}

/** Consecutive completed days ending today, or yesterday when today is not done yet. */
export function habitStreak(idx: Index, habitId: string, today: string): number {
  const days = idx.byHabit.get(habitId);
  if (!days) return 0;
  let day = days.has(today) ? today : shiftKey(today, -1);
  let n = 0;
  while (days.has(day)) {
    n += 1;
    day = shiftKey(day, -1);
  }
  return n;
}

export function bestHabitStreak(idx: Index, habitId: string): number {
  const days = [...(idx.byHabit.get(habitId) ?? [])].sort();
  let best = 0;
  let run = 0;
  let prev: string | undefined;
  for (const d of days) {
    run = prev !== undefined && shiftKey(prev, 1) === d ? run + 1 : 1;
    if (run > best) best = run;
    prev = d;
  }
  return best;
}

/** Consecutive days with at least one habit completed, ending today or yesterday. */
export function overallStreak(idx: Index, today: string): number {
  const active = (d: string) => (idx.byDate.get(d)?.size ?? 0) > 0;
  let day = active(today) ? today : shiftKey(today, -1);
  let n = 0;
  while (active(day)) {
    n += 1;
    day = shiftKey(day, -1);
  }
  return n;
}

export interface MonthSummary {
  start: string;
  end: string;
  /** Last day counted: the month end, or today for the current month. */
  through: string;
  isFuture: boolean;
  daysCounted: number;
  progress: Progress;
  habitRates: HabitRate[];
  daily: { day: string; pct: number | null; done: number; total: number }[];
  activeDays: number;
  journalEntries: number;
  journalDays: number;
  pagesRead: number;
  readingSessions: number;
  readingMinutes: number;
  readingDays: number;
  booksTouched: number;
  lessons: number;
  sleepNights: number;
  avgSleep: number | null;
  avgSleepQuality: number | null;
  activityMinutes: number;
  activitySessions: number;
  exerciseSessions: number;
  wellnessDays: number;
}

const avg = (xs: number[]): number | null =>
  xs.length > 0 ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null;

export function monthSummary(ds: Dataset, idx: Index, month: Date, today: string): MonthSummary {
  const start = toKey(startOfMonth(month));
  const end = toKey(endOfMonth(month));
  const isFuture = start > today;
  const through = end < today ? end : today;
  const inMonth = (d: string) => d >= start && d <= through;
  const days = isFuture ? [] : keysBetween(start, through);

  const daily = days.map((day) => {
    const p = dayProgress(idx, day);
    return { day, pct: p.pct, done: p.done, total: p.total };
  });
  const journal = ds.journalDates.filter(inMonth);
  const sessions = ds.sessions.filter((s) => inMonth(s.session_date));
  const sleep = ds.sleep.filter((s) => inMonth(s.sleep_date));
  const acts = ds.activities.filter((a) => inMonth(a.activity_date));
  const quality = sleep.flatMap((s) => (s.quality === null ? [] : [s.quality]));

  return {
    start,
    end,
    through,
    isFuture,
    daysCounted: days.length,
    progress: isFuture
      ? { done: 0, total: 0, pct: null, habitsDone: 0, habitsDue: 0, tasksDone: 0, tasksTotal: 0 }
      : rangeProgress(idx, start, end, today),
    habitRates: isFuture ? [] : idx.habits.map((h) => habitRate(idx, h, start, end, today)),
    daily,
    activeDays: days.filter((d) => (idx.byDate.get(d)?.size ?? 0) > 0).length,
    journalEntries: journal.length,
    journalDays: new Set(journal).size,
    pagesRead: sessions.reduce((a, s) => a + s.pages_read, 0),
    readingSessions: sessions.length,
    readingMinutes: sessions.reduce((a, s) => a + (s.minutes ?? 0), 0),
    readingDays: new Set(sessions.map((s) => s.session_date)).size,
    booksTouched: new Set(sessions.map((s) => s.book_id)).size,
    lessons: ds.lessons.filter((l) => inMonth(toKey(new Date(l.created_at)))).length,
    sleepNights: sleep.length,
    avgSleep: avg(sleep.map((s) => Number(s.hours))),
    avgSleepQuality: avg(quality),
    activityMinutes: acts.reduce((a, x) => a + x.duration_minutes, 0),
    activitySessions: acts.length,
    exerciseSessions: acts.filter((a) => a.kind === "exercise").length,
    wellnessDays: new Set([...sleep.map((s) => s.sleep_date), ...acts.map((a) => a.activity_date)]).size,
  };
}

export const previousMonth = (month: Date): Date => subMonths(month, 1);

export const SLEEP_GOAL_HOURS = 8;
export type SleepRange = "day" | "week" | "month";
const SLEEP_SPAN: Record<SleepRange, number> = { day: 1, week: 7, month: 30 };

export interface SleepSummary {
  /** Average hours over the logged nights in the period, or null when none are logged. */
  hours: number | null;
  /** Hours as a share of the goal, or null when no night is logged. */
  pct: number | null;
  nights: number;
  span: number;
}

/** Sleep for the period ending today: last night, the last 7 days or the last 30 days. Only logged nights count. */
export function sleepSummary(
  sleep: Pick<SleepLike, "sleep_date" | "hours">[],
  today: string,
  range: SleepRange,
  goal: number = SLEEP_GOAL_HOURS,
): SleepSummary {
  const span = SLEEP_SPAN[range];
  const from = shiftKey(today, -span);
  const logged = sleep.filter((s) => s.sleep_date > from && s.sleep_date <= today);
  const hours = avg(logged.map((s) => Number(s.hours)));
  return {
    hours,
    pct: hours === null ? null : Math.round((hours / goal) * 100),
    nights: new Set(logged.map((s) => s.sleep_date)).size,
    span,
  };
}
