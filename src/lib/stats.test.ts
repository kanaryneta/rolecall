import { describe, expect, it } from "vitest";
import { cvStats, summary, weeklyProgress } from "@/lib/stats";
import { makeJob } from "@/lib/test-data";

describe("weeklyProgress", () => {
  it("counts applications sent since Sunday, not wishes", () => {
    const jobs = [
      makeJob({ appliedOn: "2026-12-20" }), // Sunday
      makeJob({ appliedOn: "2026-12-22" }),
      makeJob({ appliedOn: "2026-12-19" }), // last week
      makeJob({ appliedOn: "2026-12-21", status: "WISH" }),
    ];
    const p = weeklyProgress(jobs, "2026-12-22", 4);
    expect(p).toMatchObject({ count: 2, percent: 50, done: false, daysLeft: 4 });
    expect(weeklyProgress(jobs, "2026-12-22", 2).done).toBe(true);
  });
});

describe("summary and cvStats", () => {
  const interviewedThenRejected = makeJob({
    status: "REJECTED",
    cvName: "v2",
    events: [{ id: "e", kind: "STATUS", status: "INTERVIEW", text: "", createdAt: "" }],
  });
  const waiting = makeJob({ status: "APPLIED", cvName: "v2" });
  const wish = makeJob({ status: "WISH" });

  it("counts a rejection after an interview as a positive answer", () => {
    expect(summary([interviewedThenRejected, waiting, wish])).toEqual({ applied: 2, inProcess: 1, responseRate: 50 });
    expect(cvStats("v2", [interviewedThenRejected, waiting, wish])).toEqual({ sent: 2, advanced: 1 });
  });
});
