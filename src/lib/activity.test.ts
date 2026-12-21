import { describe, expect, it } from "vitest";
import { activityReport, averageMinutes, countPing, formatMinutes } from "@/lib/activity";

describe("countPing", () => {
  const now = new Date("2026-12-21T10:00:00Z"); // 12:00 in Israel

  it("counts a minute and a person the first time ever", () => {
    expect(countPing(null, now)).toEqual({ minutes: 1, users: 1 });
  });

  it("counts only a minute later the same day", () => {
    expect(countPing(new Date("2026-12-21T09:58:00Z"), now)).toEqual({ minutes: 1, users: 0 });
  });

  it("skips a ping less than 50 seconds after the last one (a second tab)", () => {
    expect(countPing(new Date("2026-12-21T09:59:20Z"), now)).toBeNull();
  });

  it("counts the person again on a new day in Israel, even if UTC is the same day", () => {
    // 21:59 UTC on the 20th is 23:59 on the 20th in Israel; 22:01 UTC is the 21st.
    const before = new Date("2026-12-20T21:59:00Z");
    const after = new Date("2026-12-20T22:01:00Z");
    expect(countPing(before, after)).toEqual({ minutes: 1, users: 1 });
  });
});

describe("activityReport", () => {
  it("fills missing days with zeros, newest first, and sums the period", () => {
    const report = activityReport(
      [
        { day: "2026-12-21", users: 2, minutes: 30, guests: 1 },
        { day: "2026-12-19", users: 1, minutes: 5, guests: 0 },
        { day: "2026-11-01", users: 9, minutes: 99, guests: 4 }, // outside the period
      ],
      "2026-12-21",
      3,
    );
    expect(report.days).toEqual([
      { day: "2026-12-21", users: 2, minutes: 30, guests: 1 },
      { day: "2026-12-20", users: 0, minutes: 0, guests: 0 },
      { day: "2026-12-19", users: 1, minutes: 5, guests: 0 },
    ]);
    expect(report.visits).toBe(3);
    expect(report.minutes).toBe(35);
    expect(report.guests).toBe(1);
    expect(report.averageMinutes).toBe(12);
    expect(report.activeDays).toBe(2);
  });

  it("counts a day with only a new guest as a day with visits", () => {
    const report = activityReport([{ day: "2026-12-21", users: 0, minutes: 0, guests: 2 }], "2026-12-21", 7);
    expect(report.activeDays).toBe(1);
    expect(report.guests).toBe(2);
  });

  it("has an average of 0 when nobody came", () => {
    expect(activityReport([], "2026-12-21", 7).averageMinutes).toBe(0);
  });
});

describe("averageMinutes and formatMinutes", () => {
  it("rounds the average", () => {
    expect(averageMinutes(10, 3)).toBe(3);
    expect(averageMinutes(0, 0)).toBe(0);
  });

  it("writes minutes, or hours and minutes", () => {
    expect(formatMinutes(8)).toBe("8 דק׳");
    expect(formatMinutes(95)).toBe("1:35 שעות");
    expect(formatMinutes(120)).toBe("2:00 שעות");
  });
});
