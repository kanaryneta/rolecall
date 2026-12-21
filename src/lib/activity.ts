import { addDays, todayInIsrael, type Day } from "@/lib/dates";

// The site's activity numbers (DailyActivity, shown on /admin): while the
// site is open and on screen, the browser says "still here" once a minute
// (src/components/activity-ping.tsx), and each one counts a minute. Numbers
// only, nothing per person (Neta's choice, 21.12.2026).

export const PING_EVERY_MS = 60_000;

// Two tabs, or a ping right after coming back to the tab, must not count two
// minutes in one: a ping this soon after the last counted one is skipped.
export const MIN_GAP_MS = 50_000;

// What one ping adds: nothing (too soon), or a minute, and a person when it
// is their first minute of the day (Israel time). `last` is the last counted
// minute of this user, the only thing kept per person.
export function countPing(last: Date | null, now: Date): { minutes: 1; users: 0 | 1 } | null {
  if (last && now.getTime() - last.getTime() < MIN_GAP_MS) return null;
  const newToday = !last || todayInIsrael(last) !== todayInIsrael(now);
  return { minutes: 1, users: newToday ? 1 : 0 };
}

// guests: new guest accounts that day ("כניסה כאורח"). They are also in
// `users` and `minutes` once they use the site.
export type ActivityDay = { day: Day; users: number; minutes: number; guests: number };

// The last `days` days up to `today`, newest first, with the days nobody came
// as zeros, and the totals for the period.
export function activityReport(rows: ActivityDay[], today: Day, days: number) {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const list: ActivityDay[] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(today, -i);
    list.push(byDay.get(day) ?? { day, users: 0, minutes: 0, guests: 0 });
  }
  const visits = list.reduce((sum, d) => sum + d.users, 0);
  const minutes = list.reduce((sum, d) => sum + d.minutes, 0);
  const guests = list.reduce((sum, d) => sum + d.guests, 0);
  return {
    days: list,
    // "Visits" and not "people": someone who came on three days is counted
    // three times, because nothing says who came on which day.
    visits,
    minutes,
    guests,
    averageMinutes: averageMinutes(minutes, visits),
    activeDays: list.filter((d) => d.users > 0 || d.guests > 0).length,
  };
}

// Minutes per person per day, rounded to a whole minute.
export function averageMinutes(minutes: number, users: number) {
  return users ? Math.round(minutes / users) : 0;
}

// "95" -> "1:35 שעות", "8" -> "8 דק׳".
export function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} דק׳`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}:${String(m).padStart(2, "0")} שעות`;
}
