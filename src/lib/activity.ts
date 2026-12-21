import { addDays, type Day } from "@/lib/dates";

// Time on the site, per person and day (UserActivity, shown on /admin): while
// the site is open and on screen, the browser says "still here" once a minute
// (src/components/activity-ping.tsx), and each one counts a minute.

export const PING_EVERY_MS = 60_000;

// Two tabs, or a ping right after coming back to the tab, must not count two
// minutes in one: a ping this soon after the last counted one is skipped.
export const MIN_GAP_MS = 50_000;

// Whether a ping counts as a minute. `last` is this user's last counted one.
export function countsAsMinute(last: Date | null, now: Date) {
  return !last || now.getTime() - last.getTime() >= MIN_GAP_MS;
}

// How many weeks back the grid on /admin goes, this week included.
export const ACTIVITY_WEEKS = 5;

export type Person = { id: string; name: string; isGuest: boolean };
export type PersonDay = { userId: string; day: Day; minutes: number };

// One week of the grid: its seven days (from the Sunday `start`), and a row
// per person with the minutes of each day. Registered people are always
// there, guests only in a week they used the site. Most time first.
export function activityWeek<P extends Person>(people: P[], rows: PersonDay[], start: Day) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const byKey = new Map(rows.map((r) => [`${r.userId} ${r.day}`, r.minutes]));
  const list = people
    .map((person) => {
      const minutes = days.map((day) => byKey.get(`${person.id} ${day}`) ?? 0);
      return { person, minutes, total: minutes.reduce((sum, m) => sum + m, 0) };
    })
    .filter((row) => row.total > 0 || !row.person.isGuest)
    .sort((a, b) => b.total - a.total || a.person.name.localeCompare(b.person.name, "he"));
  return { days, rows: list };
}

// "95" -> "1:35 שעות", "8" -> "8 דק׳".
export function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} דק׳`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}:${String(m).padStart(2, "0")} שעות`;
}
