import { isClosed } from "@/lib/statuses";
import type { JobView } from "@/lib/types";

// The order of "כל ההגשות". Pinned jobs (📌, the `starred` column) are always
// first. Then, by her choice (Neta, 22.12.2026):
// - "urgent": the nearest next step on top (a late one before it), then the
//   open jobs with no date, then the closed ones.
// - "recent": the most recently updated.

export type JobOrder = "urgent" | "recent";

type Sortable = Pick<JobView, "updatedAt" | "starred" | "status" | "nextDate" | "nextTime">;

// Sorts as text: the date and time, then "open", then "closed". A step with no
// time comes after the timed ones of its day.
const urgentKey = (j: Sortable) => (isClosed(j.status) ? "closed" : j.nextDate ? `${j.nextDate} ${j.nextTime || "99"}` : "a-open");

export function sortJobs<T extends Sortable>(jobs: T[], order: JobOrder): T[] {
  return [...jobs].sort((a, b) => {
    const pinned = Number(b.starred) - Number(a.starred);
    if (pinned) return pinned;
    if (order === "urgent") {
      const [x, y] = [urgentKey(a), urgentKey(b)];
      if (x !== y) return x < y ? -1 : 1;
    }
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}
