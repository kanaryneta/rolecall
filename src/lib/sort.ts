import type { JobView } from "@/lib/types";

// The order of "כל ההגשות": pinned jobs first (📌, the `starred` column,
// once "משרת חלום"), then the most recently updated. There is no other order
// to choose since 21.12.2026 (Neta's choice: the sort menu only cluttered).

type Sortable = Pick<JobView, "updatedAt" | "starred">;

export function sortJobs<T extends Sortable>(jobs: T[]): T[] {
  return [...jobs].sort((a, b) => Number(b.starred) - Number(a.starred) || b.updatedAt.localeCompare(a.updatedAt));
}
