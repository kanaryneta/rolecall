import { describe, expect, it } from "vitest";
import type { AttentionItem } from "@/lib/attention";
import { morningReminder, reminderKey, unseenCount } from "@/lib/reminders";

const item = (company: string, when: string, task: string, urgent: boolean) =>
  ({ job: { id: company, company }, when, task, urgent, rank: 0 }) as unknown as AttentionItem;

describe("reminders", () => {
  const items = [
    item("גלבוע", "היום 16:00", "שיחת סינון", true),
    item("אורבית", "13 ימים בלי תשובה", "לשלוח מייל מעקב", true),
    item("נובה", "בעוד 2 ימים", "ראיון טכני", false),
  ];

  it("counts what this device hasn't seen, and a new timing is new again", () => {
    expect(unseenCount(items, new Set())).toBe(3);
    const seen = new Set(items.map(reminderKey));
    expect(unseenCount(items, seen)).toBe(0);
    const tomorrow = [item("נובה", "מחר", "ראיון טכני", false)];
    expect(unseenCount(tomorrow, seen)).toBe(1);
  });

  it("sends the urgent items in the morning, and nothing when there are none", () => {
    expect(morningReminder(items)).toEqual({
      title: "RoleCall · 2 משימות להיום",
      body: "היום 16:00 · גלבוע: שיחת סינון\n13 ימים בלי תשובה · אורבית: לשלוח מייל מעקב",
      url: "/?p=week",
      badge: 2,
    });
    expect(morningReminder([items[2]])).toBeNull();
  });

  it("shows three and says how many more", () => {
    const many = Array.from({ length: 5 }, (_, n) => item(`חברה ${n}`, "היום", "משימה", true));
    const body = morningReminder(many)!.body.split("\n");
    expect(body).toHaveLength(4);
    expect(body[3]).toBe("ועוד 2 משימות");
    expect(morningReminder(many.slice(0, 1))!.title).toBe("RoleCall · משימה אחת להיום");
  });
});
