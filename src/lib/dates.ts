// Calendar days ("2026-12-20") as the app uses them.
//
// Users are in Israel, the server runs in UTC. A "day" here is always a day on
// the Israeli calendar, written as "YYYY-MM-DD". The database keeps these in
// `@db.Date` columns, which Prisma hands over as a Date at UTC midnight, so
// converting with the UTC getters never shifts the day.

export const APP_TIME_ZONE = "Asia/Jerusalem";

export type Day = string; // "YYYY-MM-DD"

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDay(value: string): value is Day {
  if (!DAY_RE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Today on the Israeli calendar, whatever time zone this code runs in.
export function todayInIsrael(now = new Date()): Day {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

// "2026-12-20" -> Date at UTC midnight, for a `@db.Date` column.
export function dayToDate(day: Day): Date {
  return new Date(`${day}T00:00:00Z`);
}

// A `@db.Date` value from the database -> "2026-12-20".
export function dateToDay(date: Date): Day {
  return date.toISOString().slice(0, 10);
}

export function addDays(day: Day, days: number): Day {
  const date = dayToDate(day);
  date.setUTCDate(date.getUTCDate() + days);
  return dateToDay(date);
}

// Whole calendar days from `from` to `to` (positive when `to` is later).
export function daysBetween(from: Day, to: Day): number {
  return Math.round((dayToDate(to).getTime() - dayToDate(from).getTime()) / 86_400_000);
}

// 0 = Sunday ... 6 = Saturday.
export function weekday(day: Day): number {
  return dayToDate(day).getUTCDay();
}

// The Sunday that starts the week of `day` (the Israeli work week), moved by
// `offset` weeks.
export function weekStart(day: Day, offset = 0): Day {
  return addDays(day, -weekday(day) + 7 * offset);
}

// "היום", "אתמול", "בעוד 3 ימים", "לפני שבועיים"... `day` as seen from `today`.
export function relativeDay(day: Day, today: Day): string {
  const n = daysBetween(day, today);
  if (n === 0) return "היום";
  if (n === 1) return "אתמול";
  if (n === -1) return "מחר";
  if (n < 0) return `בעוד ${-n} ימים`;
  if (n < 14) return `לפני ${n} ימים`;
  if (n < 60) {
    const weeks = Math.round(n / 7);
    return weeks === 2 ? "לפני שבועיים" : `לפני ${weeks} שבועות`;
  }
  const months = Math.round(n / 30);
  return months === 2 ? "לפני חודשיים" : `לפני ${months} חודשים`;
}

// How soon a day is, for its color, everywhere on the site (22.12.2026):
// "now" (red) today or late, so red always means "do it now"; "soon" (yellow)
// tomorrow and up to 3 days, time to prepare; "later" (gray) the rest.
export function urgency(day: Day, today: Day): "now" | "soon" | "later" {
  const n = daysBetween(today, day);
  return n <= 0 ? "now" : n <= 3 ? "soon" : "later";
}

// "יום ד׳", "שבת"
export function shortWeekday(day: Day): string {
  return new Intl.DateTimeFormat("he-IL", { weekday: "short", timeZone: "UTC" }).format(dayToDate(day));
}

// "20 בדצמ׳"
export function shortDay(day: Day): string {
  return new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "short", timeZone: "UTC" }).format(dayToDate(day));
}

// "20" and "דצמ׳", for a date written as a big number over the month.
export const dayOfMonth = (day: Day) => dayToDate(day).getUTCDate();
export function shortMonth(day: Day): string {
  return new Intl.DateTimeFormat("he-IL", { month: "short", timeZone: "UTC" }).format(dayToDate(day));
}

// "20/12"
export function numericDay(day: Day): string {
  const date = dayToDate(day);
  return `${date.getUTCDate()}/${date.getUTCMonth() + 1}`;
}

// A moment (event time) in Israel time: "20 בדצמ׳, 14:05".
export function shortDateTime(iso: string): string {
  return new Intl.DateTimeFormat("he-IL", {
    timeZone: APP_TIME_ZONE,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
