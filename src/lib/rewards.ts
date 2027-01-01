import { z } from "zod";

export const RANKS = [
  { name: "Starter", points: 0, reward: "All core tracking" },
  { name: "Steady", points: 500, reward: "Extra accent colours" },
  { name: "Disciplined", points: 1500, reward: "Custom quote collection" },
  { name: "Relentless", points: 4000, reward: "Shareable progress card" },
  { name: "Master", points: 9000, reward: "Year-in-review report" },
  { name: "Atlas", points: 20000, reward: "Atlas emblem and profile theme" },
] as const;
export const ENCHANTMENTS = [
  { name: "Ember", days: 3, reward: "Ember emblem" },
  { name: "Anchor", days: 7, reward: "Thicker sand ring" },
  { name: "Iron Will", days: 14, reward: "Segmented ring" },
  { name: "Momentum", days: 30, reward: "Double ring" },
  { name: "Unbroken", days: 60, reward: "Profile frame" },
  { name: "Summit", days: 100, reward: "Shareable summit card" },
] as const;
export const HEROES = [
  { name: "The Climber", rule: "Habits on 25 days", path: "M6 42 22 16 30 28 38 10 58 42 M18 23 22 28 26 23" },
  { name: "The Limit Breaker", rule: "16 exercise sessions", path: "M41 10 A24 24 0 1 0 54 26 M36 5 40 16 51 13 M48 20 57 18" },
  { name: "The Scholar", rule: "Reading on 20 days", path: "M32 15 Q18 7 7 14 L7 47 Q20 40 32 49 Q44 40 57 47 L57 14 Q45 7 32 15 L32 49 M14 23 25 22 M39 22 50 23" },
  { name: "The Still Mind", rule: "Journal on 20 days", path: "M6 32 H58 M16 42 H48 M23 22 H41" },
  { name: "The Dawn Keeper", rule: "25 nights with 7h+ sleep", path: "M7 42 H57 M16 42 A16 16 0 0 1 48 42 M32 12 V19 M9 22 15 28 M55 22 49 28" },
] as const;
const rewardSchema = z.object({
  total: z.number(), daily: z.number(), today: z.string(), rank: z.string(), streak: z.number(), best: z.number(), completedDays: z.number(), restBalance: z.number(), titles: z.array(z.string()),
  account: z.object({ timezone: z.string(), selected_title: z.string().nullable(), accent: z.string(), atlas_theme: z.boolean() }),
  awards: z.array(z.object({ award: z.string(), earned_at: z.string(), seen_at: z.string().nullable() })),
  history: z.array(z.object({ day: z.string(), state: z.enum(["done", "rest"]) })),
});
export type Rewards = z.infer<typeof rewardSchema>;
export const parseRewards = (value: unknown): Rewards => rewardSchema.parse(value);
export const hasReward = (data: Rewards, name: string) => data.awards.some((a) => a.award === name);
export const nextRank = (data: Rewards) => RANKS.find((r) => r.points > data.total);
export const visibleHero = (data: Rewards) => data.titles.includes(data.account.selected_title ?? "") ? data.account.selected_title : null;

/** Which rank camp has been reached, and how far (0 to 1) toward the next. */
export function campProgress(total: number): { camp: number; part: number } {
  let camp = 0;
  while (camp + 1 < RANKS.length && total >= RANKS[camp + 1]!.points) camp++;
  const next = RANKS[camp + 1];
  return { camp, part: next ? Math.max(0, total - RANKS[camp]!.points) / (next.points - RANKS[camp]!.points) : 0 };
}

/** Totals for one year. A figure with no records is null, never zero. */
export function yearReview(rows: { points: { points: number }[]; habits: unknown[]; journal: unknown[]; reading: { pages_read: number }[]; sleep: { hours: number }[]; exercise: unknown[] }): Record<string, number | null> {
  const count = (xs: unknown[]) => (xs.length ? xs.length : null);
  const sum = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) : null);
  const sleep = sum(rows.sleep.map((s) => Number(s.hours)));
  return {
    "Points earned": sum(rows.points.map((p) => p.points)),
    "Habit check-ins": count(rows.habits),
    "Journal entries": count(rows.journal),
    "Pages read": sum(rows.reading.map((s) => s.pages_read)),
    "Average sleep (h)": sleep === null ? null : Math.round((sleep / rows.sleep.length) * 10) / 10,
    "Exercise sessions": count(rows.exercise),
  };
}

/** The ring style of the highest ring Enchantment earned. */
export const ringStyle = (data: Rewards) => (["Momentum", "Iron Will", "Anchor"] as const).find((n) => hasReward(data, n));

/** File contains only the facts the owner explicitly elects to share, no account identifiers. */
export function progressCardSvg(data: Rewards, summit = false): string {
  if (!hasReward(data, summit ? "Summit" : "Relentless")) throw new Error("This card is not unlocked yet.");
  const title = summit ? "Summit" : data.rank;
  // Rank comes from the fixed server allowlist; never embed custom text or account details.
  if (![...RANKS.map((r) => r.name), "Summit"].includes(title as typeof RANKS[number]["name"])) throw new Error("Unknown award");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080"><rect width="1080" height="1080" fill="#0F0F11"/><rect x="60" y="60" width="960" height="960" rx="24" fill="none" stroke="#E3D5B8"/><g fill="#E3D5B8" font-family="Georgia,serif" text-anchor="middle"><text x="540" y="180" font-family="sans-serif" font-size="30" letter-spacing="6">D-ATLAS</text><text x="540" y="330" font-size="86">${title}</text><text x="540" y="520" font-size="120">${data.total}</text><text x="540" y="580" font-family="sans-serif" font-size="28">earned points</text><text x="540" y="710" font-family="sans-serif" font-size="34">${data.streak} day protected streak</text><text x="540" y="820" font-family="sans-serif" font-size="26">${data.today}</text><text x="540" y="935" font-size="32">Build yourself. Track your evolution.</text></g></svg>`;
}
export function downloadRewardCard(data: Rewards, summit = false) {
  const url = URL.createObjectURL(new Blob([progressCardSvg(data, summit)], { type: "image/svg+xml" }));
  const a = document.createElement("a"); a.href = url; a.download = summit ? "d-atlas-summit.svg" : "d-atlas-progress.svg";
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
