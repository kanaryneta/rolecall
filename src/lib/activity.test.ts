import { describe, expect, it } from "vitest";
import { countsAsMinute, formatMinutes, monthCells, monthStart, summarizeDays } from "@/lib/activity";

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

describe("summarizeDays", () => {
  it("counts people by length of visit, demo apart, and finds the median", () => {
    const [day] = summarizeDays([
      { day: "2026-12-21", isGuest: false, minutes: 90, count: 1 },
      { day: "2026-12-21", isGuest: false, minutes: 5, count: 600 },
      { day: "2026-12-21", isGuest: true, minutes: 6, count: 399 },
    ]);
    expect(day).toEqual({
      day: "2026-12-21",
      people: 1000,
      guests: 399,
      median: 5,
      lengths: [
        { members: 600, guests: 0 },
        { members: 0, guests: 399 },
        { members: 0, guests: 0 },
        { members: 0, guests: 0 },
        { members: 1, guests: 0 },
      ],
    });
  });

  it("keeps days apart, and has nothing for days without visits", () => {
    const days = summarizeDays([
      { day: "2026-12-20", isGuest: false, minutes: 3, count: 1 },
      { day: "2026-12-21", isGuest: true, minutes: 8, count: 2 },
    ]);
    expect(days.map((d) => [d.day, d.people, d.median])).toEqual([["2026-12-20", 1, 3], ["2026-12-21", 2, 8]]);
    expect(summarizeDays([])).toEqual([]);
  });
});

describe("monthStart and monthCells", () => {
  it("moves between months, over a new year too", () => {
    expect(monthStart("2026-12-21")).toBe("2026-12-01");
    expect(monthStart("2026-12-21", 1)).toBe("2027-01-01");
    expect(monthStart("2026-01-31", -1)).toBe("2025-12-01");
  });

  it("starts the month under its day of the week", () => {
    const cells = monthCells("2026-12-01"); // a Tuesday
    expect(cells.slice(0, 3)).toEqual([null, null, "2026-12-01"]);
    expect(cells).toHaveLength(2 + 31);
  });
});

describe("formatMinutes", () => {
  it("writes minutes, or hours and minutes", () => {
    expect(formatMinutes(8)).toBe("8 דק׳");
    expect(formatMinutes(95)).toBe("1:35 שעות");
    expect(formatMinutes(120)).toBe("2:00 שעות");
  });
});
