import { describe, expect, it } from "vitest";
import { greetingKind, greetingText, introText } from "@/lib/greeting";

const at = (iso: string) => new Date(iso);

describe("greeting", () => {
  it("is for a new account on the first sign-in, within an hour of signing up", () => {
    expect(greetingKind(at("2026-12-20T10:20:00Z"), at("2026-12-20T10:00:00Z"))).toBe("new");
    expect(greetingKind(at("2026-12-20T11:30:00Z"), at("2026-12-20T10:00:00Z"))).toBe("returning");
    expect(greetingKind(at("2026-12-25T09:00:00Z"), at("2026-12-20T10:00:00Z"))).toBe("returning");
  });

  it("says hello by first name", () => {
    expect(greetingText("new", "מיכל")).toBe("היי מיכל! 👋 אני העוזרת האישית שלך בחיפוש העבודה, אפשר להתייעץ איתי בכל נושא.");
    expect(greetingText("returning", "נטע")).toBe("היי נטע 👋, טוב לראות אותך שוב!");
  });

  it("works without a name", () => {
    expect(introText("")).toMatch(/^היי! 👋 אני העוזרת/);
    expect(greetingText("returning", "")).toBe("היי 👋, טוב לראות אותך שוב!");
  });
});
