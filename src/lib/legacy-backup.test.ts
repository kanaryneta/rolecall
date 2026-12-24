import { describe, expect, it } from "vitest";
import { fromLegacyBackup } from "@/lib/legacy-backup";
import { backupSchema } from "@/lib/validation/schemas";

const oldJob = {
  id: "abc",
  company: "מנדיי",
  role: "Full Stack",
  status: "interview",
  applied: "2026-12-01",
  lastStatus: "2026-12-10",
  cv: "CV_FS",
  contact: "דנה",
  model: "היברידי",
  desc: "תיאור",
  ask: "מה הצוות?",
  next: "ראיון טכני",
  nextDate: "2026-12-22",
  star: true,
  log: [
    { d: "2026-12-01T08:00:00.000Z", k: "status", t: "סטטוס: הוגש" },
    { d: "2026-12-05T09:00:00.000Z", k: "note", t: "דיברתי עם דנה" },
  ],
};

describe("fromLegacyBackup", () => {
  it("translates an old artifact backup", () => {
    const result = backupSchema.parse(
      fromLegacyBackup({
        jobs: [oldJob],
        answers: [{ id: "1", q: "ספרי על עצמך", a: "אני…" }],
        cvs: [{ id: "2", name: "CV_FS", for: "Full Stack", link: "", notes: "" }],
        contacts: [{ id: "3", name: "דנה", org: "מנדיי", kind: "", phone: "054", email: "", notes: "" }],
        meta: [{ id: "settings", goal: 7 }],
      }),
    );
    const job = result.jobs[0];
    expect(job).toMatchObject({
      status: "INTERVIEW",
      appliedOn: "2026-12-01",
      statusSince: "2026-12-10",
      cvName: "CV_FS",
      contactName: "דנה",
      workModel: "היברידי",
      description: "תיאור",
      questions: "מה הצוות?",
      nextStep: "ראיון טכני",
      starred: true,
    });
    expect(job.events).toEqual([
      { kind: "STATUS", status: "APPLIED", text: "סטטוס: הוגש", createdAt: "2026-12-01T08:00:00.000Z" },
      { kind: "NOTE", status: null, text: "דיברתי עם דנה", createdAt: "2026-12-05T09:00:00.000Z" },
    ]);
    expect(result.answers).toEqual([{ question: "ספרי על עצמך", answer: "אני…", starred: false, hidden: false, level: null, fromInterview: false, topic: "", hint: "" }]);
    expect(result.cvs[0].forRoles).toBe("Full Stack");
    expect(result.contacts[0].name).toBe("דנה");
    expect(result.weeklyGoal).toBe(7);
  });

  it("accepts the very first format, a plain list of jobs", () => {
    const result = backupSchema.parse(fromLegacyBackup([oldJob]));
    expect(result.jobs[0].company).toBe("מנדיי");
  });

  it("leaves a current backup as it is", () => {
    const current = { jobs: [{ company: "אינטל", role: "QA", status: "APPLIED", appliedOn: "2026-12-01" }], weeklyGoal: 5 };
    expect(backupSchema.parse(fromLegacyBackup(current))).toMatchObject(current);
  });
});
