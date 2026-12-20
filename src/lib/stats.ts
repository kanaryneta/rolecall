import { daysBetween, weekStart, weekday, type Day } from "@/lib/dates";
import { ADVANCED } from "@/lib/statuses";
import type { JobView } from "@/lib/types";

const sent = (jobs: JobView[]) => jobs.filter((j) => j.status !== "WISH");

// Did this job ever get past "applied"? Counts jobs that later closed too: a
// rejection after an interview still means the CV worked.
export function everAdvanced(job: JobView) {
  return ADVANCED.includes(job.status) || job.events.some((e) => e.status !== null && ADVANCED.includes(e.status));
}

// "יעד שבועי": applications sent this week (Sunday to today).
export function weeklyProgress(jobs: JobView[], today: Day, goal: number) {
  const from = weekStart(today);
  const count = sent(jobs).filter((j) => j.appliedOn && j.appliedOn >= from && j.appliedOn <= today).length;
  const daysLeft = 6 - weekday(today); // Saturday is the last day
  return { count, goal, percent: Math.min(100, Math.round((count / Math.max(1, goal)) * 100)), done: count >= goal, daysLeft };
}

export function summary(jobs: JobView[]) {
  const applied = sent(jobs);
  const advanced = applied.filter(everAdvanced).length;
  return {
    applied: applied.length,
    inProcess: jobs.filter((j) => ADVANCED.includes(j.status) || j.status === "APPLIED").length,
    responseRate: applied.length ? Math.round((advanced / applied.length) * 100) : 0,
  };
}

// How a CV version did: sent to how many jobs, how many moved on.
export function cvStats(cvName: string, jobs: JobView[]) {
  const withCv = jobs.filter((j) => j.cvName === cvName);
  return { sent: withCv.length, advanced: withCv.filter(everAdvanced).length };
}

// Applications sent on a given day (for the calendar).
export const sentOn = (jobs: JobView[], day: Day) => sent(jobs).filter((j) => j.appliedOn === day).length;

// Days since the job was applied for, or null.
export const daysSinceApplied = (job: JobView, today: Day) => (job.appliedOn ? daysBetween(job.appliedOn, today) : null);
