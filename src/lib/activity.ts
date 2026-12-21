import { addDays, weekday, type Day } from "@/lib/dates";

// Time on the site, per visit (one person on one day, without who:
// DailyVisit, shown on /admin). While the site is open and on screen, the
// browser says "still here" once a minute (src/components/activity-ping.tsx),
// and each one counts a minute.

export const PING_EVERY_MS = 60_000;

// Two tabs, or a ping right after coming back to the tab, must not count two
// minutes in one: a ping this soon after the last counted one is skipped.
export const MIN_GAP_MS = 50_000;

// Whether a ping counts as a minute. `last` is this user's last counted one.
export function countsAsMinute(last: Date | null, now: Date) {
  return !last || now.getTime() - last.getTime() >= MIN_GAP_MS;
}

// The calendar on /admin shows a day as groups by length and not as a list of
// people, so 3 visits and 1,000 look the same. `upTo` is included.
export const LENGTHS = [
  { label: "עד 5 דק׳", upTo: 5 },
  { label: "6–15 דק׳", upTo: 15 },
  { label: "16–30 דק׳", upTo: 30 },
  { label: "31–60 דק׳", upTo: 60 },
  { label: "מעל שעה", upTo: Infinity },
] as const;

// How many visits of exactly this length there were on a day.
export type VisitGroup = { day: Day; isGuest: boolean; minutes: number; count: number };

export type DaySummary = {
  day: Day;
  people: number;
  guests: number;
  median: number; // half stayed this long or less
  lengths: { members: number; guests: number }[]; // like LENGTHS
};

// One summary per day that had visits.
export function summarizeDays(groups: VisitGroup[]): DaySummary[] {
  const byDay = new Map<Day, VisitGroup[]>();
  for (const g of groups) byDay.set(g.day, [...(byDay.get(g.day) ?? []), g]);
  return [...byDay].map(([day, list]) => {
    const lengths = LENGTHS.map(() => ({ members: 0, guests: 0 }));
    for (const g of list) {
      lengths[LENGTHS.findIndex((l) => g.minutes <= l.upTo)][g.isGuest ? "guests" : "members"] += g.count;
    }
    const people = list.reduce((sum, g) => sum + g.count, 0);
    const guests = list.reduce((sum, g) => sum + (g.isGuest ? g.count : 0), 0);
    let seen = 0;
    const median = [...list].sort((a, b) => a.minutes - b.minutes).find((g) => (seen += g.count) >= people / 2)?.minutes ?? 0;
    return { day, people, guests, median, lengths };
  });
}

// The first day of the month of `day`, moved by `offset` months.
export function monthStart(day: Day, offset = 0): Day {
  const [year, month] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 10);
}

// A month as calendar cells from Sunday: null before the 1st.
export function monthCells(start: Day): (Day | null)[] {
  const cells: (Day | null)[] = Array(weekday(start)).fill(null);
  for (let day = start; day < monthStart(start, 1); day = addDays(day, 1)) cells.push(day);
  return cells;
}

// "95" -> "1:35 שעות", "8" -> "8 דק׳".
export function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} דק׳`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}:${String(m).padStart(2, "0")} שעות`;
}
