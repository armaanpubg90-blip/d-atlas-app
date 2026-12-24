import { addDays, format, parseISO } from "date-fns";

/** Calendar days are stored and compared as local "yyyy-MM-dd" keys. */
export const toKey = (d: Date): string => format(d, "yyyy-MM-dd");
export const fromKey = (k: string): Date => parseISO(k);
export const todayKey = (): string => toKey(new Date());
export const shiftKey = (k: string, days: number): string => toKey(addDays(fromKey(k), days));

/** Every day key from start to end, inclusive. Empty when end is before start. */
export function keysBetween(start: string, end: string): string[] {
  const out: string[] = [];
  for (let k = start; k <= end; k = shiftKey(k, 1)) out.push(k);
  return out;
}

export const prettyDate = (k: string): string => format(fromKey(k), "EEE, d MMM yyyy");
export const shortDate = (k: string): string => format(fromKey(k), "d MMM");
