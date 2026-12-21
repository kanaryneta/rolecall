import { describe, expect, it } from "vitest";
import { sortJobs } from "@/lib/sort";
import { makeJob } from "@/lib/test-data";

const ids = (jobs: { id: string }[]) => jobs.map((j) => j.id);

describe("the order of the jobs", () => {
  const jobs = [
    makeJob({ id: "old", updatedAt: "2026-12-01" }),
    makeJob({ id: "new", updatedAt: "2026-12-03" }),
    makeJob({ id: "pin1", updatedAt: "2026-11-01", starred: true }),
    makeJob({ id: "pin2", updatedAt: "2026-12-02", starred: true }),
  ];

  it("recent: pinned first, then the most recently updated", () => {
    expect(ids(sortJobs(jobs, "recent"))).toEqual(["pin2", "pin1", "new", "old"]);
  });

  it("urgent: pinned, late, nearest, no date, closed", () => {
    const dated = [
      ...jobs,
      makeJob({ id: "closed", status: "REJECTED", nextDate: "2026-12-20", updatedAt: "2026-12-09" }),
      makeJob({ id: "in3", nextDate: "2026-12-25" }),
      makeJob({ id: "today-any", nextDate: "2026-12-22" }),
      makeJob({ id: "today-16", nextDate: "2026-12-22", nextTime: "16:00" }),
      makeJob({ id: "late", nextDate: "2026-12-19" }),
    ];
    expect(ids(sortJobs(dated, "urgent"))).toEqual(["pin2", "pin1", "late", "today-16", "today-any", "in3", "new", "old", "closed"]);
  });
});
