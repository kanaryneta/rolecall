import { describe, expect, it } from "vitest";
import { sortJobs } from "@/lib/sort";

const job = (company: string, updatedAt: string, starred = false) => ({ company, updatedAt, starred });

describe("the order of the jobs", () => {
  const jobs = [job("א", "2026-12-01"), job("ב", "2026-12-03"), job("ג", "2026-11-01", true), job("ד", "2026-12-02", true)];

  it("puts pinned jobs first, then the most recently updated", () => {
    expect(sortJobs(jobs).map((j) => j.company)).toEqual(["ד", "ג", "ב", "א"]);
  });

  it("without pins, just the most recently updated", () => {
    const plain = jobs.map((j) => ({ ...j, starred: false }));
    expect(sortJobs(plain).map((j) => j.company)).toEqual(["ב", "ד", "א", "ג"]);
  });
});
