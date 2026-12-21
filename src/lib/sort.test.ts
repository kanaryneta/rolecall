import { describe, expect, it } from "vitest";
import { sortJobs } from "@/lib/sort";

const job = (company: string, updatedAt: string, starred = false) =>
  ({ company, appliedOn: "", status: "APPLIED" as const, updatedAt, starred });

describe("the order of the jobs", () => {
  const jobs = [job("א", "2026-12-01"), job("ב", "2026-12-03"), job("ג", "2026-11-01", true), job("ד", "2026-12-02", true)];

  it("puts pinned jobs first, each group in the chosen order", () => {
    expect(sortJobs(jobs, "updated").map((j) => j.company)).toEqual(["ד", "ג", "ב", "א"]);
    expect(sortJobs(jobs, "company").map((j) => j.company)).toEqual(["ג", "ד", "א", "ב"]);
  });

  it("keeps the order without pins", () => {
    const plain = jobs.map((j) => ({ ...j, starred: false }));
    expect(sortJobs(plain, "updated").map((j) => j.company)).toEqual(["ב", "ד", "א", "ג"]);
  });
});
