import { describe, expect, it } from "vitest";

import { buildReflectionFacts, buildReport } from "@/lib/report";
import { pickNextQuote, QUOTES } from "@/lib/quotes";
import { buildIndex, dayProgress, habitStreak, monthSummary, overallStreak, sleepSummary, type Dataset } from "@/lib/stats";

const empty: Dataset = { habits: [], completions: [], tasks: [], journalDates: [], sleep: [], activities: [], sessions: [], lessons: [] };
const habit = (id: string, created: string) => ({ id, name: id, created_at: `${created}T08:00:00` });
const done = (habit_id: string, completed_on: string) => ({ habit_id, completed_on });

describe("progress", () => {
  it("shows no percentage when nothing is scheduled", () => {
    expect(dayProgress(buildIndex(empty), "2026-03-10").pct).toBeNull();
  });

  it("counts habits and tasks completed out of those scheduled that day", () => {
    const idx = buildIndex({
      habits: [habit("a", "2026-03-01"), habit("b", "2026-03-01")],
      completions: [done("a", "2026-03-10")],
      tasks: [
        { due_on: "2026-03-10", completed_at: "2026-03-10T10:00:00Z" },
        { due_on: "2026-03-10", completed_at: null },
      ],
    });
    expect(dayProgress(idx, "2026-03-10")).toMatchObject({ done: 2, total: 4, pct: 50 });
  });

  it("does not count days before a habit existed", () => {
    const idx = buildIndex({ habits: [habit("a", "2026-03-10")], completions: [], tasks: [] });
    expect(dayProgress(idx, "2026-03-09").total).toBe(0);
    expect(dayProgress(idx, "2026-03-10").total).toBe(1);
  });
});

describe("streaks", () => {
  const idx = buildIndex({
    habits: [habit("a", "2026-03-01")],
    completions: [done("a", "2026-03-07"), done("a", "2026-03-08"), done("a", "2026-03-09")],
    tasks: [],
  });

  it("keeps a streak alive while today is still open", () => {
    expect(habitStreak(idx, "a", "2026-03-10")).toBe(3);
    expect(overallStreak(idx, "2026-03-10")).toBe(3);
  });

  it("breaks a streak after a full missed day", () => {
    expect(habitStreak(idx, "a", "2026-03-11")).toBe(0);
  });
});

describe("monthly summary and report", () => {
  const ds: Dataset = {
    ...empty,
    habits: [habit("a", "2026-02-01")],
    completions: [done("a", "2026-02-01"), done("a", "2026-02-02")],
    sessions: [{ book_id: "b", session_date: "2026-02-03", pages_read: 30, minutes: null }],
  };
  const idx = buildIndex(ds);

  it("uses the real month length, including February", () => {
    const feb = monthSummary(ds, idx, new Date(2026, 1, 15), "2026-03-10");
    expect(feb.end).toBe("2026-02-28");
    expect(feb.progress).toMatchObject({ habitsDone: 2, habitsDue: 28, pct: 7 });
    expect(feb.pagesRead).toBe(30);
  });

  it("only counts the current month up to today", () => {
    const mar = monthSummary(ds, idx, new Date(2026, 2, 1), "2026-03-10");
    expect(mar.daysCounted).toBe(10);
    expect(mar.progress.habitsDue).toBe(10);
  });

  it("reports an empty month as empty instead of inventing progress", () => {
    const jan = monthSummary(ds, idx, new Date(2026, 0, 1), "2026-03-10");
    const dec = monthSummary(ds, idx, new Date(2025, 11, 1), "2026-03-10");
    const report = buildReport(jan, dec, "January 2026", "December 2025");
    expect(jan.progress.pct).toBeNull();
    expect(report).toHaveLength(1);
    expect(report[0]?.lines[0]).toContain("Nothing was recorded");
  });
});

describe("quote rotation", () => {
  it("never repeats the current quote or one already seen in the cycle", () => {
    const seen = QUOTES.slice(0, 38).map((q) => q.id);
    const next = pickNextQuote(seen, 38, () => 0);
    expect(next.quote.id).toBe(39);
  });

  it("starts a new cycle once every quote was shown", () => {
    const all = QUOTES.map((q) => q.id);
    const next = pickNextQuote(all, 40, () => 0);
    expect(next.quote.id).not.toBe(40);
    expect(next.seen).toEqual([next.quote.id]);
  });
});

describe("monthly reflection facts", () => {
  const march = new Date(2026, 2, 1);
  const notes = {
    journal: [
      { entry_date: "2026-03-05", title: "Good day", content: "", achievements: "Ran 5 km", lessons: "", improvements: "" },
      { entry_date: "2026-02-20", title: "February note", content: "", achievements: "", lessons: "", improvements: "" },
    ],
    bookLessons: [{ created_at: "2026-03-06T10:00:00", content: "Small steps compound" }],
  };

  it("gives nothing to reflect on when the month has no records", () => {
    const cur = monthSummary(empty, buildIndex(empty), march, "2026-03-31");
    expect(buildReflectionFacts(cur, cur, "March 2026", "February 2026", notes)).toBeNull();
  });

  it("includes only that month's saved numbers and notes", () => {
    const ds: Dataset = { ...empty, habits: [habit("a", "2026-03-01")], completions: [done("a", "2026-03-05")], journalDates: ["2026-03-05"] };
    const idx = buildIndex(ds);
    const cur = monthSummary(ds, idx, march, "2026-03-10");
    const prev = monthSummary(ds, idx, new Date(2026, 1, 1), "2026-03-10");
    const facts = buildReflectionFacts(cur, prev, "March 2026", "February 2026", notes) ?? "";
    expect(facts).toContain("1 habit check-in out of 10 scheduled");
    expect(facts).toContain("Ran 5 km");
    expect(facts).toContain("Small steps compound");
    expect(facts).not.toContain("February note");
  });
});

describe("sleep circle", () => {
  const nights = [
    { sleep_date: "2026-03-10", hours: 6 },
    { sleep_date: "2026-03-08", hours: 8 },
    { sleep_date: "2026-02-20", hours: 7 },
    { sleep_date: "2026-01-01", hours: 2 },
  ];

  it("shows no hours and no percentage when no night is logged", () => {
    expect(sleepSummary([], "2026-03-10", "day")).toMatchObject({ hours: null, pct: null, nights: 0 });
    expect(sleepSummary(nights, "2026-03-11", "day")).toMatchObject({ hours: null, pct: null });
  });

  it("measures last night against the 8 hour goal", () => {
    expect(sleepSummary(nights, "2026-03-10", "day")).toMatchObject({ hours: 6, pct: 75, nights: 1, span: 1 });
  });

  it("averages only the logged nights of the last 7 and 30 days", () => {
    expect(sleepSummary(nights, "2026-03-10", "week")).toMatchObject({ hours: 7, pct: 88, nights: 2, span: 7 });
    expect(sleepSummary(nights, "2026-03-10", "month")).toMatchObject({ hours: 7, pct: 88, nights: 3, span: 30 });
  });
});
