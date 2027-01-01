import { queryOptions, useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";
import { parseSummary, type AdminSummary } from "./admin-stats";
import { shiftKey, todayKey } from "./dates";
import { parseRewards, yearReview, type Rewards } from "./rewards";
import { buildIndex, type Dataset } from "./stats";
import { track } from "./usage";

export type Profile = Tables<"profiles">;
export type Habit = Tables<"habits">;
export type Completion = Pick<Tables<"habit_completions">, "id" | "habit_id" | "completed_on">;
export type Task = Tables<"tasks">;
export type JournalEntry = Tables<"journal_entries">;
export type SleepLog = Tables<"sleep_logs">;
export type ActivityLog = Tables<"activity_logs">;
export type Book = Tables<"books">;
export type ReadingSession = Tables<"reading_sessions">;
export type BookLesson = Tables<"book_lessons">;
export type MonthlyReflection = Pick<Tables<"monthly_reflections">, "month" | "content" | "generated_at">;

/** Statistics look back this far; older records stay saved but are not loaded for charts. */
const HISTORY_DAYS = 400;
const since = () => shiftKey(todayKey(), -HISTORY_DAYS);

interface Page<T> {
  data: T[] | null;
  error: { message: string } | null;
  count: number | null;
}

/** Reads every matching row, page by page, because one response is capped. */
async function readAll<T>(run: (from: number, to: number) => PromiseLike<Page<T>>): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error, count } = await run(out.length, out.length + 999);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    out.push(...rows);
    if (rows.length === 0 || count === null || out.length >= count) return out;
  }
}

const check = (res: { error: { message: string } | null }): void => {
  if (res.error) throw new Error(res.error.message);
};

const must = <T>(res: { data: T | null; error: { message: string } | null }): T => {
  if (res.error) throw new Error(res.error.message);
  if (res.data === null) throw new Error("Nothing was returned.");
  return res.data;
};

export const keys = {
  profile: ["profile"] as QueryKey,
  habits: ["habits"] as QueryKey,
  completions: ["completions"] as QueryKey,
  tasks: ["tasks"] as QueryKey,
  journal: ["journal"] as QueryKey,
  journalDates: ["journal", "dates"] as QueryKey,
  sleep: ["sleep"] as QueryKey,
  activities: ["activities"] as QueryKey,
  books: ["books"] as QueryKey,
  sessions: ["sessions"] as QueryKey,
  lessons: ["lessons"] as QueryKey,
  reflections: ["reflections"] as QueryKey,
  rewards: ["rewards"] as QueryKey,
  quotes: ["custom-quotes"] as QueryKey,
};

/* ---------- reads ---------- */

export const useProfile = () =>
  useQuery({
    queryKey: keys.profile,
    queryFn: async (): Promise<Profile> => {
      const { data: auth } = await supabase.auth.getUser();
      const user = auth.user;
      if (!user) throw new Error("You are signed out.");
      const existing = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      check(existing);
      if (existing.data) return existing.data;
      return must(await supabase.from("profiles").insert({ id: user.id }).select("*").single());
    },
  });

export const useHabits = () =>
  useQuery({
    queryKey: keys.habits,
    queryFn: () =>
      readAll<Habit>((a, b) =>
        supabase.from("habits").select("*", { count: "exact" }).order("created_at").order("id").range(a, b),
      ),
  });

export const useCompletions = () =>
  useQuery({
    queryKey: keys.completions,
    queryFn: () =>
      readAll<Completion>((a, b) =>
        supabase
          .from("habit_completions")
          .select("id,habit_id,completed_on", { count: "exact" })
          .gte("completed_on", since())
          .order("completed_on")
          .order("id")
          .range(a, b),
      ),
  });

export const useTasks = () =>
  useQuery({
    queryKey: keys.tasks,
    queryFn: () =>
      readAll<Task>((a, b) =>
        supabase.from("tasks").select("*", { count: "exact" }).gte("due_on", since()).order("due_on").order("id").range(a, b),
      ),
  });

export const useJournalDates = () =>
  useQuery({
    queryKey: keys.journalDates,
    queryFn: async () =>
      (
        await readAll<{ entry_date: string }>((a, b) =>
          supabase
            .from("journal_entries")
            .select("entry_date", { count: "exact" })
            .gte("entry_date", since())
            .order("entry_date")
            .order("id")
            .range(a, b),
        )
      ).map((r) => r.entry_date),
  });

const JOURNAL_PAGE = 20;
export const useJournal = (search: string) =>
  useInfiniteQuery({
    queryKey: [...keys.journal, "list", search],
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<JournalEntry[]> => {
      let q = supabase.from("journal_entries").select("*");
      const term = search.replace(/[,()%*\\"]/g, " ").trim();
      if (term) {
        const like = `%${term}%`;
        q = q.or(
          ["title", "content", "achievements", "lessons", "improvements"].map((c) => `${c}.ilike."${like}"`).join(","),
        );
      }
      return must(
        await q
          .order("entry_date", { ascending: false })
          .order("id")
          .range(pageParam, pageParam + JOURNAL_PAGE - 1),
      );
    },
    getNextPageParam: (last, all) => (last.length < JOURNAL_PAGE ? undefined : all.reduce((n, p) => n + p.length, 0)),
  });

export const useSleep = () =>
  useQuery({
    queryKey: keys.sleep,
    queryFn: () =>
      readAll<SleepLog>((a, b) =>
        supabase
          .from("sleep_logs")
          .select("*", { count: "exact" })
          .gte("sleep_date", since())
          .order("sleep_date", { ascending: false })
          .order("id")
          .range(a, b),
      ),
  });

export const useActivities = () =>
  useQuery({
    queryKey: keys.activities,
    queryFn: () =>
      readAll<ActivityLog>((a, b) =>
        supabase
          .from("activity_logs")
          .select("*", { count: "exact" })
          .gte("activity_date", since())
          .order("activity_date", { ascending: false })
          .order("id")
          .range(a, b),
      ),
  });

export const useBooks = () =>
  useQuery({
    queryKey: keys.books,
    queryFn: () =>
      readAll<Book>((a, b) =>
        supabase.from("books").select("*", { count: "exact" }).order("created_at", { ascending: false }).order("id").range(a, b),
      ),
  });

export const useSessions = () =>
  useQuery({
    queryKey: keys.sessions,
    queryFn: () =>
      readAll<ReadingSession>((a, b) =>
        supabase
          .from("reading_sessions")
          .select("*", { count: "exact" })
          .order("session_date", { ascending: false })
          .order("id")
          .range(a, b),
      ),
  });

export const useLessons = () =>
  useQuery({
    queryKey: keys.lessons,
    queryFn: () =>
      readAll<BookLesson>((a, b) =>
        supabase
          .from("book_lessons")
          .select("*", { count: "exact" })
          .order("created_at", { ascending: false })
          .order("id")
          .range(a, b),
      ),
  });

export type JournalNote = Pick<JournalEntry, "entry_date" | "title" | "content" | "achievements" | "lessons" | "improvements">;
/** Journal text for one month (first and last day as local keys), for the monthly reflection. */
export const useMonthJournal = (start: string, end: string) =>
  useQuery({
    queryKey: [...keys.journal, "month", start, end],
    queryFn: () =>
      readAll<JournalNote>((a, b) =>
        supabase
          .from("journal_entries")
          .select("entry_date,title,content,achievements,lessons,improvements", { count: "exact" })
          .gte("entry_date", start)
          .lte("entry_date", end)
          .order("entry_date")
          .order("id")
          .range(a, b),
      ),
  });

/** The saved reflection for a month ("yyyy-MM"), or null when none has been written. */
export const useReflection = (month: string) =>
  useQuery({
    queryKey: [...keys.reflections, month],
    queryFn: async (): Promise<MonthlyReflection | null> => {
      const res = await supabase.from("monthly_reflections").select("month,content,generated_at").eq("month", month).maybeSingle();
      if (res.error) throw new Error(res.error.message);
      return res.data;
    },
  });

/** Everything the dashboard, analytics and reports calculate from. */
export function useDataset() {
  const habits = useHabits();
  const completions = useCompletions();
  const tasks = useTasks();
  const journalDates = useJournalDates();
  const sleep = useSleep();
  const activities = useActivities();
  const sessions = useSessions();
  const lessons = useLessons();
  const all = [habits, completions, tasks, journalDates, sleep, activities, sessions, lessons];
  const isLoading = all.some((q) => q.isLoading);
  const error = all.find((q) => q.error)?.error ?? null;

  const dataset = useMemo<Dataset | null>(() => {
    if (!habits.data || !completions.data || !tasks.data || !journalDates.data || !sleep.data || !activities.data || !sessions.data || !lessons.data)
      return null;
    return {
      habits: habits.data,
      completions: completions.data,
      tasks: tasks.data,
      journalDates: journalDates.data,
      sleep: sleep.data.map((s) => ({ ...s, hours: Number(s.hours) })),
      activities: activities.data,
      sessions: sessions.data,
      lessons: lessons.data,
    };
  }, [habits.data, completions.data, tasks.data, journalDates.data, sleep.data, activities.data, sessions.data, lessons.data]);

  const index = useMemo(() => (dataset ? buildIndex(dataset) : null), [dataset]);
  const refetch = () => all.forEach((q) => void q.refetch());
  return { dataset, index, isLoading, error, refetch };
}

/* ---------- admin ---------- */

/** Whether the signed-in account is an admin, as answered by the database. */
export const adminRoleQuery = (userId: string) =>
  queryOptions({
    queryKey: ["admin", "role", userId],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<boolean> => must(await supabase.rpc("has_role", { _user_id: userId, _role: "admin" })),
  });

/** Anonymous totals for a range of UTC days, and the day counting began. The database refuses anyone who isn't an admin. */
export const useAdminAnalytics = (from: string, to: string) =>
  useQuery({
    queryKey: ["admin", "analytics", from, to],
    queryFn: async (): Promise<{ summary: AdminSummary; recordingSince: string | null }> => {
      const [summary, first] = await Promise.all([
        supabase.rpc("admin_analytics_summary", { _from: from, _to: to }),
        supabase.from("analytics_events").select("created_at").order("created_at").limit(1).maybeSingle(),
      ]);
      check(first);
      return { summary: parseSummary(must(summary)), recordingSince: first.data ? new Date(first.data.created_at).toISOString().slice(0, 10) : null };
    },
  });

/* ---------- writes ---------- */

function useWrite<V>(fn: (v: V) => Promise<unknown>, invalidate: QueryKey[], success?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      if (success) toast.success(success);
    },
    onError: (e: Error) => toast.error("That didn't save", { description: e.message }),
    onSettled: () => Promise.all([...invalidate, keys.rewards].map((k) => qc.invalidateQueries({ queryKey: k }))),
  });
}

export const useUpdateProfile = () =>
  useWrite(
    async (v: { id: string; display_name?: string; current_quote_id?: number; seen_quote_ids?: number[] }) => {
      const { id, ...rest } = v;
      check(await supabase.from("profiles").update(rest).eq("id", id));
    },
    [keys.profile],
  );

export type HabitInput = Pick<TablesInsert<"habits">, "name" | "description" | "category"> & { id?: string };
export const useSaveHabit = () =>
  useWrite(
    async ({ id, ...v }: HabitInput) => {
      check(id ? await supabase.from("habits").update(v).eq("id", id) : await supabase.from("habits").insert(v));
    },
    [keys.habits],
    "Habit saved",
  );

export const useDeleteHabit = () =>
  useWrite(
    async (id: string) => {
      check(await supabase.from("habits").delete().eq("id", id));
    },
    [keys.habits, keys.completions],
    "Habit deleted",
  );

/** Marks or unmarks a habit for a day. The screen updates at once and rolls back if saving fails. */
export function useToggleCompletion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { habitId: string; day: string; done: boolean }) => {
      if (v.done) {
        check(
          await supabase
            .from("habit_completions")
            .upsert({ habit_id: v.habitId, completed_on: v.day }, { onConflict: "habit_id,completed_on", ignoreDuplicates: true }),
        );
        track("habit_completed");
      } else check(await supabase.from("habit_completions").delete().eq("habit_id", v.habitId).eq("completed_on", v.day));
    },
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: keys.completions });
      const before = qc.getQueryData<Completion[]>(keys.completions);
      qc.setQueryData<Completion[]>(keys.completions, (old = []) => {
        const rest = old.filter((c) => !(c.habit_id === v.habitId && c.completed_on === v.day));
        return v.done ? [...rest, { id: `pending-${v.habitId}-${v.day}`, habit_id: v.habitId, completed_on: v.day }] : rest;
      });
      return { before };
    },
    onError: (e: Error, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(keys.completions, ctx.before);
      toast.error("That didn't save", { description: e.message });
    },
    onSettled: () => Promise.all([keys.completions, keys.rewards].map((k) => qc.invalidateQueries({ queryKey: k }))),
  });
}

export const useAddTask = () =>
  useWrite(async (v: { title: string; due_on: string }) => {
    check(await supabase.from("tasks").insert(v));
  }, [keys.tasks]);

export const useToggleTask = () =>
  useWrite(async (v: { id: string; done: boolean }) => {
    check(await supabase.from("tasks").update({ completed_at: v.done ? new Date().toISOString() : null }).eq("id", v.id));
  }, [keys.tasks]);

export const useDeleteTask = () =>
  useWrite(async (id: string) => {
    check(await supabase.from("tasks").delete().eq("id", id));
  }, [keys.tasks]);

export type JournalInput = Pick<
  TablesInsert<"journal_entries">,
  "entry_date" | "title" | "content" | "achievements" | "lessons" | "improvements"
> & { id?: string };
export const useSaveJournal = () =>
  useWrite(
    async ({ id, ...v }: JournalInput) => {
      check(id ? await supabase.from("journal_entries").update(v).eq("id", id) : await supabase.from("journal_entries").insert(v));
    },
    [keys.journal],
    "Entry saved",
  );

export const useDeleteJournal = () =>
  useWrite(
    async (id: string) => {
      check(await supabase.from("journal_entries").delete().eq("id", id));
    },
    [keys.journal],
    "Entry deleted",
  );

export type SleepInput = Pick<TablesInsert<"sleep_logs">, "sleep_date" | "hours" | "bedtime" | "wake_time" | "quality" | "note"> & {
  id?: string;
};
export const useSaveSleep = () =>
  useWrite(
    async ({ id, ...v }: SleepInput) => {
      const result = id ? await supabase.from("sleep_logs").update(v).eq("id", id) : await supabase.from("sleep_logs").insert(v);
      if (result.error?.code === "23505") throw new Error("Sleep is already logged for that date. Edit the existing night instead.");
      check(result);
      if (!id) track("sleep_logged");
    },
    [keys.sleep],
    "Sleep saved",
  );

export const useDeleteSleep = () =>
  useWrite(
    async (id: string) => {
      check(await supabase.from("sleep_logs").delete().eq("id", id));
    },
    [keys.sleep],
    "Sleep record deleted",
  );

export type ActivityInput = Pick<
  TablesInsert<"activity_logs">,
  "activity_date" | "kind" | "activity_type" | "duration_minutes" | "intensity" | "steps" | "distance_km" | "note"
> & { id?: string };
export const useSaveActivity = () =>
  useWrite(
    async ({ id, ...v }: ActivityInput) => {
      check(id ? await supabase.from("activity_logs").update(v).eq("id", id) : await supabase.from("activity_logs").insert(v));
    },
    [keys.activities],
    "Activity saved",
  );

export const useDeleteActivity = () =>
  useWrite(
    async (id: string) => {
      check(await supabase.from("activity_logs").delete().eq("id", id));
    },
    [keys.activities],
    "Activity deleted",
  );

export type BookInput = Pick<TablesInsert<"books">, "title" | "author" | "total_pages" | "status"> & { id?: string };
export const useSaveBook = () =>
  useWrite(
    async ({ id, ...v }: BookInput) => {
      check(id ? await supabase.from("books").update(v).eq("id", id) : await supabase.from("books").insert(v));
    },
    [keys.books],
    "Book saved",
  );

export const useDeleteBook = () =>
  useWrite(
    async (id: string) => {
      check(await supabase.from("books").delete().eq("id", id));
    },
    [keys.books, keys.sessions, keys.lessons],
    "Book deleted",
  );

export const useAddSession = () =>
  useWrite(
    async (v: Pick<TablesInsert<"reading_sessions">, "book_id" | "session_date" | "pages_read" | "minutes" | "note">) => {
      check(await supabase.from("reading_sessions").insert(v));
    },
    [keys.sessions],
    "Reading session saved",
  );

export const useDeleteSession = () =>
  useWrite(async (id: string) => {
    check(await supabase.from("reading_sessions").delete().eq("id", id));
  }, [keys.sessions]);

export const useAddLesson = () =>
  useWrite(
    async (v: { book_id: string; content: string }) => {
      check(await supabase.from("book_lessons").insert(v));
    },
    [keys.lessons],
    "Lesson saved",
  );

export const useDeleteLesson = () =>
  useWrite(async (id: string) => {
    check(await supabase.from("book_lessons").delete().eq("id", id));
  }, [keys.lessons]);

/* ---------- rewards (calculated by the database) ---------- */

interface RewardChange {
  _rest?: string;
  _title?: string;
  _accent?: string;
  _theme?: boolean;
  _ack?: boolean;
}

const callRewards = async (change: RewardChange = {}): Promise<Rewards> =>
  parseRewards(must(await supabase.rpc("my_rewards", { _timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...change })));

export const useRewards = () => useQuery({ queryKey: keys.rewards, queryFn: () => callRewards() });

export function useRewardAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: callRewards,
    onSuccess: (data) => qc.setQueryData(keys.rewards, data),
    onError: (e: Error) => toast.error("That didn't save", { description: e.message }),
  });
}

export const useCustomQuotes = () =>
  useQuery({
    queryKey: keys.quotes,
    queryFn: () =>
      readAll<Tables<"custom_quotes">>((a, b) =>
        supabase.from("custom_quotes").select("*", { count: "exact" }).order("created_at", { ascending: false }).order("id").range(a, b),
      ),
  });

export const useSaveCustomQuote = () =>
  useWrite(
    async (v: { text: string; author: string }) => {
      check(await supabase.from("custom_quotes").insert(v));
    },
    [keys.quotes],
    "Quote saved",
  );

export const useDeleteCustomQuote = () =>
  useWrite(async (id: string) => {
    check(await supabase.from("custom_quotes").delete().eq("id", id));
  }, [keys.quotes]);

export const useRewardYear = (year: number) =>
  useQuery({
    queryKey: [...keys.rewards, "year", year],
    queryFn: async () => {
      const from = `${year}-01-01`;
      const to = `${year}-12-31`;
      const [points, habits, journal, reading, sleep, exercise] = await Promise.all([
        readAll<{ points: number }>((a, b) => supabase.from("reward_days").select("points", { count: "exact" }).gte("day", from).lte("day", to).order("day").range(a, b)),
        readAll<{ id: string }>((a, b) => supabase.from("habit_completions").select("id", { count: "exact" }).gte("completed_on", from).lte("completed_on", to).order("id").range(a, b)),
        readAll<{ id: string }>((a, b) => supabase.from("journal_entries").select("id", { count: "exact" }).gte("entry_date", from).lte("entry_date", to).order("id").range(a, b)),
        readAll<{ pages_read: number }>((a, b) => supabase.from("reading_sessions").select("pages_read", { count: "exact" }).gte("session_date", from).lte("session_date", to).order("id").range(a, b)),
        readAll<{ hours: number }>((a, b) => supabase.from("sleep_logs").select("hours", { count: "exact" }).gte("sleep_date", from).lte("sleep_date", to).order("id").range(a, b)),
        readAll<{ id: string }>((a, b) => supabase.from("activity_logs").select("id", { count: "exact" }).eq("kind", "exercise").gte("activity_date", from).lte("activity_date", to).order("id").range(a, b)),
      ]);
      return yearReview({ points, habits, journal, reading, sleep, exercise });
    },
  });
