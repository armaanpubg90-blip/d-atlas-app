import type { MonthSummary } from "./stats";

export interface ReportSection {
  title: string;
  lines: string[];
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const signed = (n: number, unit = "") => `${n > 0 ? "+" : ""}${n}${unit}`;

function compareLine(label: string, cur: number, prev: number, unit = ""): string {
  if (cur === prev) return `${label}: ${cur}${unit}, the same as the month before.`;
  return `${label}: ${cur}${unit} against ${prev}${unit} the month before (${signed(Math.round((cur - prev) * 10) / 10, unit)}).`;
}

/**
 * Builds the written monthly report from saved records only.
 * Anything without records is reported as missing rather than estimated.
 */
export function buildReport(cur: MonthSummary, prev: MonthSummary, label: string, prevLabel: string): ReportSection[] {
  const hasAnything =
    cur.progress.total > 0 ||
    cur.journalEntries > 0 ||
    cur.readingSessions > 0 ||
    cur.sleepNights > 0 ||
    cur.activitySessions > 0;

  if (cur.isFuture) {
    return [{ title: "Overall summary", lines: [`${label} has not started yet, so there is nothing to report.`] }];
  }
  if (!hasAnything) {
    return [
      {
        title: "Overall summary",
        lines: [
          `Nothing was recorded in ${label}. No habits were scheduled and there are no journal, reading or wellness records, so no progress can be reported for this month.`,
        ],
      },
    ];
  }

  const prevHas = prev.progress.total > 0;
  const rated = cur.habitRates.filter((h) => h.pct !== null);
  const prevById = new Map(prev.habitRates.map((h) => [h.id, h]));

  const achievements: string[] = [];
  if (cur.progress.habitsDone > 0)
    achievements.push(
      `Completed ${plural(cur.progress.habitsDone, "habit check-in")} out of ${cur.progress.habitsDue} scheduled.`,
    );
  if (cur.progress.tasksDone > 0)
    achievements.push(`Finished ${plural(cur.progress.tasksDone, "task")} out of ${cur.progress.tasksTotal} planned.`);
  if (cur.activeDays > 0)
    achievements.push(`Completed at least one habit on ${cur.activeDays} of ${plural(cur.daysCounted, "day")}.`);
  for (const h of rated.filter((x) => (x.pct ?? 0) >= 80 && x.due >= 5))
    achievements.push(`Kept "${h.name}" at ${h.pct}% (${h.done} of ${h.due} days).`);
  if (cur.pagesRead > 0) achievements.push(`Read ${plural(cur.pagesRead, "page")} in ${plural(cur.readingSessions, "session")}.`);
  if (cur.journalEntries > 0) achievements.push(`Wrote ${plural(cur.journalEntries, "journal entry", "journal entries")}.`);
  if (cur.exerciseSessions > 0) achievements.push(`Logged ${plural(cur.exerciseSessions, "exercise session")}.`);
  if (achievements.length === 0) achievements.push("No completed habits, tasks, reading, journaling or exercise were recorded this month.");

  const consistency: string[] = [];
  if (cur.progress.pct === null) consistency.push("No habits or tasks were scheduled, so a completion rate cannot be calculated.");
  else if (!prevHas) consistency.push(`Completion rate was ${cur.progress.pct}%. ${prevLabel} has no records, so there is nothing to compare it with.`);
  else {
    const diff = cur.progress.pct - (prev.progress.pct ?? 0);
    consistency.push(
      diff > 0
        ? `Completion rate rose from ${prev.progress.pct}% to ${cur.progress.pct}% (${signed(diff, " points")}).`
        : diff < 0
          ? `Completion rate fell from ${prev.progress.pct}% to ${cur.progress.pct}% (${signed(diff, " points")}).`
          : `Completion rate held steady at ${cur.progress.pct}%.`,
    );
    consistency.push(compareLine("Days with at least one habit done", cur.activeDays, prev.activeDays));
  }

  const improved: string[] = [];
  const neglected: string[] = [];
  for (const h of rated) {
    const before = prevById.get(h.id);
    if (before && before.pct !== null && h.pct !== null && h.pct - before.pct >= 10)
      improved.push(`"${h.name}" improved from ${before.pct}% to ${h.pct}%.`);
    if (h.due >= 3 && (h.pct ?? 0) < 40)
      neglected.push(
        h.done === 0 ? `"${h.name}" was not completed at all (0 of ${h.due} days).` : `"${h.name}" was completed on ${h.done} of ${h.due} days (${h.pct}%).`,
      );
  }
  if (improved.length === 0)
    improved.push(prevHas ? "No habit improved by 10 points or more compared with the month before." : "There are no records from the month before to measure improvement against.");
  if (neglected.length === 0)
    neglected.push(rated.length > 0 ? "No habit fell below 40% this month." : "No habits were tracked this month.");

  const reading: string[] = [];
  if (cur.readingSessions === 0) reading.push("No reading sessions were recorded this month.");
  else {
    reading.push(
      `${plural(cur.pagesRead, "page")} across ${plural(cur.readingSessions, "session")} on ${plural(cur.readingDays, "day")}, in ${plural(cur.booksTouched, "book")}.`,
    );
    if (cur.readingMinutes > 0) reading.push(`${plural(cur.readingMinutes, "minute")} of reading time recorded.`);
  }
  reading.push(cur.lessons > 0 ? `${plural(cur.lessons, "lesson")} saved from your books.` : "No lessons were saved from books this month.");

  const observations: string[] = [];
  observations.push(
    cur.journalEntries > 0
      ? `You reflected in your journal on ${plural(cur.journalDays, "day")}.`
      : "No journal entries were written, so there are no reflections to draw on.",
  );
  if (cur.sleepNights > 0 && cur.avgSleep !== null)
    observations.push(
      `Sleep was logged on ${plural(cur.sleepNights, "night")}, averaging ${cur.avgSleep} hours${cur.avgSleepQuality !== null ? ` with an average quality of ${cur.avgSleepQuality} out of 5` : ""}.`,
    );
  else observations.push("No sleep was logged this month.");
  observations.push(
    cur.activitySessions > 0
      ? `${plural(cur.activityMinutes, "active minute")} recorded across ${plural(cur.activitySessions, "activity", "activities")}.`
      : "No physical activity was logged this month.",
  );
  const best = cur.daily.filter((d) => d.pct !== null).sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0))[0];
  if (best && best.pct !== null && best.pct > 0) observations.push(`Your strongest day was ${best.day} at ${best.pct}%.`);

  const comparison: string[] = [];
  const prevAny = prevHas || prev.journalEntries > 0 || prev.readingSessions > 0 || prev.sleepNights > 0 || prev.activitySessions > 0;
  if (!prevAny) comparison.push(`${prevLabel} has no saved records, so a comparison is not possible.`);
  else {
    comparison.push(compareLine("Habit check-ins", cur.progress.habitsDone, prev.progress.habitsDone));
    comparison.push(compareLine("Pages read", cur.pagesRead, prev.pagesRead));
    comparison.push(compareLine("Journal entries", cur.journalEntries, prev.journalEntries));
    comparison.push(compareLine("Active minutes", cur.activityMinutes, prev.activityMinutes));
    if (cur.avgSleep !== null && prev.avgSleep !== null) comparison.push(compareLine("Average sleep", cur.avgSleep, prev.avgSleep, " h"));
    else comparison.push("Average sleep cannot be compared because one of the two months has no sleep records.");
  }

  const areas: string[] = [];
  if (cur.progress.pct !== null && cur.progress.pct < 60) areas.push(`Overall completion is ${cur.progress.pct}%. Consider fewer habits done more reliably.`);
  for (const h of rated.filter((x) => x.due >= 3 && (x.pct ?? 0) < 40)) areas.push(`Rebuild "${h.name}" (${h.pct}%).`);
  if (cur.journalEntries === 0) areas.push("Start journaling so there are reflections to review.");
  if (cur.readingSessions === 0) areas.push("No reading was recorded.");
  if (cur.sleepNights === 0) areas.push("Sleep was not tracked.");
  else if (cur.avgSleep !== null && cur.avgSleep < 7) areas.push(`Average sleep was ${cur.avgSleep} hours, below 7.`);
  if (cur.activitySessions === 0) areas.push("No physical activity was tracked.");
  if (cur.progress.tasksTotal > 0 && cur.progress.tasksDone < cur.progress.tasksTotal)
    areas.push(`${plural(cur.progress.tasksTotal - cur.progress.tasksDone, "planned task")} were left unfinished.`);
  if (areas.length === 0) areas.push("Nothing stands out from the saved records. Keep the current rhythm.");

  const summary: string[] = [];
  const partial = cur.through < cur.end ? ` so far (through ${cur.through})` : "";
  summary.push(
    cur.progress.pct !== null
      ? `${label}${partial}: ${cur.progress.pct}% completion, with ${cur.progress.done} of ${cur.progress.total} scheduled habits and tasks done.`
      : `${label}${partial}: no habits or tasks were scheduled.`,
  );
  summary.push(
    `Records this month: ${plural(cur.journalEntries, "journal entry", "journal entries")}, ${plural(cur.pagesRead, "page")} read, ${plural(cur.sleepNights, "night")} of sleep and ${plural(cur.activitySessions, "activity", "activities")} logged.`,
  );
  summary.push("This report uses only what you saved. Days with no records are counted as missed for scheduled habits and left out everywhere else.");

  return [
    { title: "Overall summary", lines: summary },
    { title: "Achievements", lines: achievements },
    { title: "Consistency", lines: consistency },
    { title: "Habits that improved", lines: improved },
    { title: "Habits that were neglected", lines: neglected },
    { title: "Reading and learning", lines: reading },
    { title: "Personal development observations", lines: observations },
    { title: "Compared with the month before", lines: comparison },
    { title: "Areas needing improvement", lines: areas },
  ];
}
