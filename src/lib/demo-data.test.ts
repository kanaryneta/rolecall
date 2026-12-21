import { describe, expect, it } from "vitest";
import { attentionItems } from "@/lib/attention";
import { daysBetween } from "@/lib/dates";
import { DEMO_CV_FILES } from "@/lib/demo-cv-files";
import { demoData, guestCutoff, GUEST_DAYS } from "@/lib/demo-data";
import { makeJob } from "@/lib/test-data";
import { backupJob } from "@/lib/validation/schemas";

const today = "2026-12-21";
const demo = demoData(today);
const views = demo.jobs.map((j, i) =>
  makeJob({
    ...j,
    id: `j${i}`,
    appliedOn: j.appliedOn ?? "",
    nextDate: j.nextDate ?? "",
    // As src/lib/guest.ts saves it: opened on the day of its first event.
    createdAt: `${j.events[0].day}T07:00:00.000Z`,
    events: [],
  }),
);

describe("demo data for guests", () => {
  it("gives the week page one of each reminder", () => {
    const tasks = attentionItems(views, today).map((i) => i.task);
    expect(tasks).toContain("שיחת סינון טלפונית עם רון"); // today
    expect(tasks).toContain("ראיון טכני שני עם ראש הצוות"); // in 2 days
    expect(tasks).toContain("לשלוח מייל מעקב או לבדוק סטטוס"); // no answer
    expect(tasks).toContain("להגיש או להוריד מהרשימה"); // wish
    expect(tasks).toContain("לכתוב מה למדתי"); // rejected
  });

  it("dates count from today, and nothing happened in the future", () => {
    const later = demoData("2027-03-01");
    expect(daysBetween(demo.jobs[0].nextDate!, later.jobs[0].nextDate!)).toBe(daysBetween(today, "2027-03-01"));
    for (const job of demo.jobs) {
      for (const e of job.events) expect(daysBetween(e.day, today)).toBeGreaterThanOrEqual(0);
      expect(daysBetween(job.statusSince, today)).toBeGreaterThanOrEqual(0);
    }
  });

  it("links jobs to the demo contacts and CVs", () => {
    const contacts = new Set(demo.contacts.map((c) => c.name));
    const cvs = new Set(demo.cvs.map((c) => c.name));
    for (const job of demo.jobs) {
      if (job.contactName) expect(contacts.has(job.contactName)).toBe(true);
      if (job.cvName) expect(cvs.has(job.cvName)).toBe(true);
    }
  });

  it("passes the same checks as a job restored from a backup", () => {
    for (const job of demo.jobs) {
      const events = job.events.map((e) => ({ kind: e.kind, status: e.status ?? null, text: e.text }));
      const result = backupJob.safeParse({ ...job, appliedOn: job.appliedOn ?? "", nextDate: job.nextDate ?? "", events });
      expect(result.success, job.company).toBe(true);
    }
  });

  it("gives every CV version a real PDF", () => {
    for (const cv of demo.cvs) {
      const bytes = Buffer.from(DEMO_CV_FILES[cv.file.key], "base64");
      expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
      expect(bytes.length).toBeLessThan(200_000); // kept once per guest
    }
  });

  it("uses made-up 555 phone numbers only", () => {
    const phones = [...demo.jobs.map((j) => j.phone ?? ""), ...demo.contacts.map((c) => c.phone)].filter(Boolean);
    for (const phone of phones) expect(phone.replace(/\D/g, "")).toMatch(/555\d{4}$/);
  });
});

describe("guest accounts", () => {
  it("are deleted after GUEST_DAYS days", () => {
    const now = new Date("2026-12-21T12:00:00Z");
    expect(GUEST_DAYS).toBe(7);
    expect(guestCutoff(now).toISOString()).toBe("2026-12-14T12:00:00.000Z");
  });
});
