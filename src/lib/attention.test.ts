import { describe, expect, it } from "vitest";
import { attentionItems } from "@/lib/attention";
import { makeJob } from "@/lib/test-data";

const today = "2026-12-20";

describe("attentionItems", () => {
  it("lists overdue steps first, then the nearest upcoming ones", () => {
    const items = attentionItems(
      [
        makeJob({ id: "soon", status: "INTERVIEW", nextStep: "ראיון", nextDate: "2026-12-22", nextTime: "10:30" }),
        makeJob({ id: "late", status: "SCREEN", nextStep: "שיחה", nextDate: "2026-12-18" }),
        makeJob({ id: "far", status: "INTERVIEW", nextDate: "2026-12-30" }),
      ],
      today,
    );
    expect(items.map((i) => i.job.id)).toEqual(["late", "soon"]);
    expect(items[0].task).toBe("לשלוח מייל תודה ולעדכן סטטוס");
    expect(items[1].when).toBe("בעוד 2 ימים 10:30");
    expect(items[1].urgent).toBe(false);
  });

  it("reminds to follow up after 10 days with no answer", () => {
    const items = attentionItems(
      [
        makeJob({ id: "old", status: "APPLIED", statusSince: "2026-12-05" }),
        makeJob({ id: "new", status: "APPLIED", statusSince: "2026-12-15" }),
      ],
      today,
    );
    expect(items.map((i) => i.job.id)).toEqual(["old"]);
    expect(items[0].when).toBe("15 ימים בלי תשובה");
  });

  it("asks for a lesson after a recent rejection, once", () => {
    const fresh = makeJob({ id: "r", status: "REJECTED", statusSince: "2026-12-18" });
    expect(attentionItems([fresh], today)[0].task).toBe("לכתוב מה למדתי");
    expect(attentionItems([{ ...fresh, learned: "SQL" }], today)).toEqual([]);
    expect(attentionItems([{ ...fresh, statusSince: "2026-11-01" }], today)).toEqual([]);
  });

  it("colors each item: red now, yellow soon, gray later", () => {
    const items = attentionItems(
      [
        makeJob({ id: "today", status: "SCREEN", nextDate: "2026-12-20" }),
        makeJob({ id: "in3", status: "INTERVIEW", nextDate: "2026-12-23" }),
        makeJob({ id: "in4", status: "INTERVIEW", nextDate: "2026-12-24" }),
        makeJob({ id: "silent", status: "APPLIED", statusSince: "2026-12-01" }),
        makeJob({ id: "wish", status: "WISH", createdAt: "2026-12-01T10:00:00.000Z" }),
      ],
      today,
    );
    const level = Object.fromEntries(items.map((i) => [i.job.id, i.level]));
    expect(level).toEqual({ today: "now", in3: "soon", in4: "later", silent: "now", wish: "later" });
  });

  it("hides an item closed with ✕ until its date changes", () => {
    const job = makeJob({ id: "j", status: "INTERVIEW", nextStep: "ראיון", nextDate: "2026-12-22" });
    expect(attentionItems([job], today)[0].key).toBe("next:2026-12-22");
    expect(attentionItems([{ ...job, dismissed: ["next:2026-12-22"] }], today)).toEqual([]);
    const moved = { ...job, nextDate: "2026-12-23", dismissed: ["next:2026-12-22"] };
    expect(attentionItems([moved], today).map((i) => i.key)).toEqual(["next:2026-12-23"]);
  });

  it("counts the 10 days again from a follow-up (✓)", () => {
    const job = makeJob({ id: "j", status: "APPLIED", statusSince: "2026-11-20" });
    expect(attentionItems([job], today)[0]).toMatchObject({ kind: "follow", key: "follow:2026-11-20" });
    expect(attentionItems([{ ...job, followedUpOn: "2026-12-15" }], today)).toEqual([]);
    const later = attentionItems([{ ...job, followedUpOn: "2026-12-05" }], today)[0];
    expect(later).toMatchObject({ key: "follow:2026-12-05", when: "15 ימים מאז המעקב" });
  });

  it("ignores next steps of closed processes", () => {
    expect(attentionItems([makeJob({ status: "WITHDRAWN", nextDate: "2026-12-19" })], today)).toEqual([]);
  });
});
