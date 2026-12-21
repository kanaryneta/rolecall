import { describe, expect, it } from "vitest";
import { activityWeek, countsAsMinute, formatMinutes } from "@/lib/activity";

describe("countsAsMinute", () => {
  const now = new Date("2026-12-21T10:00:00Z");

  it("counts the first time ever, and a minute after the last one", () => {
    expect(countsAsMinute(null, now)).toBe(true);
    expect(countsAsMinute(new Date("2026-12-21T09:59:00Z"), now)).toBe(true);
  });

  it("skips a ping less than 50 seconds after the last one (a second tab)", () => {
    expect(countsAsMinute(new Date("2026-12-21T09:59:20Z"), now)).toBe(false);
  });
});

describe("activityWeek", () => {
  const dana = { id: "d", name: "דנה", isGuest: false };
  const avi = { id: "a", name: "אבי", isGuest: false };
  const guest = { id: "g", name: "דמו", isGuest: true };
  const rows = [
    { userId: "d", day: "2026-12-20", minutes: 5 },
    { userId: "d", day: "2026-12-26", minutes: 70 },
    { userId: "d", day: "2026-12-27", minutes: 9 }, // the next week
    { userId: "g", day: "2026-12-21", minutes: 3 },
  ];

  it("gives each person their own minutes per day, Sunday to Saturday, most time first", () => {
    const week = activityWeek([avi, guest, dana], rows, "2026-12-20");
    expect(week.days[0]).toBe("2026-12-20");
    expect(week.days[6]).toBe("2026-12-26");
    expect(week.rows).toEqual([
      { person: dana, minutes: [5, 0, 0, 0, 0, 0, 70], total: 75 },
      { person: guest, minutes: [0, 3, 0, 0, 0, 0, 0], total: 3 },
      { person: avi, minutes: [0, 0, 0, 0, 0, 0, 0], total: 0 },
    ]);
  });

  it("leaves out guests who didn't use the site that week, but not registered people", () => {
    expect(activityWeek([avi, guest, dana], rows, "2026-12-27").rows.map((r) => r.person)).toEqual([dana, avi]);
  });
});

describe("formatMinutes", () => {
  it("writes minutes, or hours and minutes", () => {
    expect(formatMinutes(8)).toBe("8 דק׳");
    expect(formatMinutes(95)).toBe("1:35 שעות");
    expect(formatMinutes(120)).toBe("2:00 שעות");
  });
});
