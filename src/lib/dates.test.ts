import { describe, expect, it } from "vitest";
import {
  addDays,
  dateToDay,
  dayToDate,
  daysBetween,
  isDay,
  relativeDay,
  shortWeekday,
  urgency,
  todayInIsrael,
  weekStart,
} from "@/lib/dates";

describe("todayInIsrael", () => {
  it("uses the Israeli date, not the server's (UTC)", () => {
    // 23:30 UTC on Dec 19 is already 01:30 on Dec 20 in Israel (UTC+2).
    expect(todayInIsrael(new Date("2026-12-19T23:30:00Z"))).toBe("2026-12-20");
    // In summer Israel is UTC+3.
    expect(todayInIsrael(new Date("2026-07-01T21:30:00Z"))).toBe("2026-07-02");
    expect(todayInIsrael(new Date("2026-07-01T20:30:00Z"))).toBe("2026-07-01");
  });
});

describe("day conversions", () => {
  it("round-trips through a @db.Date value", () => {
    expect(dateToDay(dayToDate("2026-03-27"))).toBe("2026-03-27");
  });

  it("adds days across months and daylight saving changes", () => {
    expect(addDays("2026-03-26", 2)).toBe("2026-03-28");
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(daysBetween("2026-03-20", "2026-04-03")).toBe(14);
  });

  it("rejects days that don't exist", () => {
    expect(isDay("2026-02-30")).toBe(false);
    expect(isDay("2026-2-3")).toBe(false);
    expect(isDay("2026-02-28")).toBe(true);
  });
});

describe("weekStart", () => {
  it("is the Sunday of the week", () => {
    expect(weekStart("2026-12-20")).toBe("2026-12-20"); // a Sunday
    expect(weekStart("2026-12-26")).toBe("2026-12-20"); // Saturday
    expect(weekStart("2026-12-23", 1)).toBe("2026-12-27");
    expect(weekStart("2026-12-23", -1)).toBe("2026-12-13");
  });
});

describe("relativeDay", () => {
  const today = "2026-12-20";
  it("says it in Hebrew", () => {
    expect(relativeDay(today, today)).toBe("היום");
    expect(relativeDay("2026-12-19", today)).toBe("אתמול");
    expect(relativeDay("2026-12-21", today)).toBe("מחר");
    expect(relativeDay("2026-12-23", today)).toBe("בעוד 3 ימים");
    expect(relativeDay("2026-12-10", today)).toBe("לפני 10 ימים");
    expect(relativeDay("2026-12-06", today)).toBe("לפני שבועיים");
    expect(relativeDay("2026-10-20", today)).toBe("לפני חודשיים");
  });
});

describe("urgency", () => {
  it("is now up to tomorrow, soon for 2 to 4 days, later after that", () => {
    const today = "2026-12-21";
    expect(["2026-12-18", "2026-12-21", "2026-12-22"].map((d) => urgency(d, today))).toEqual(["now", "now", "now"]);
    expect(["2026-12-23", "2026-12-25"].map((d) => urgency(d, today))).toEqual(["soon", "soon"]);
    expect(urgency("2026-12-26", today)).toBe("later");
  });
});

describe("shortWeekday", () => {
  it("names the day in Hebrew", () => {
    expect(shortWeekday("2026-12-23")).toBe("יום ד׳");
    expect(shortWeekday("2026-12-26")).toBe("שבת");
  });
});
