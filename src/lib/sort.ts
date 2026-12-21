import type { JobStatus } from "@/generated/prisma/enums";
import { STATUSES } from "@/lib/statuses";
import type { JobView } from "@/lib/types";

// The order of "כל ההגשות": pinned jobs first (📌, the `starred` column,
// once "משרת חלום"), each group in the chosen order.

export type Sort = "updated" | "applied" | "company" | "status";

type Sortable = Pick<JobView, "company" | "appliedOn" | "status" | "updatedAt" | "starred">;

export function sortJobs<T extends Sortable>(jobs: T[], sort: Sort): T[] {
  const order = (s: JobStatus) => STATUSES.findIndex((x) => x.value === s);
  return [...jobs].sort(
    (a, b) =>
      Number(b.starred) - Number(a.starred) ||
      (sort === "company" ? a.company.localeCompare(b.company, "he")
      : sort === "applied" ? b.appliedOn.localeCompare(a.appliedOn)
      : sort === "status" ? order(a.status) - order(b.status)
      : b.updatedAt.localeCompare(a.updatedAt)),
  );
}
