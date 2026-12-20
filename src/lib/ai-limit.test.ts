import { describe, expect, it } from "vitest";
import { DAILY_AI_LIMIT, dailyAiLimit, withinLimit } from "@/lib/ai-limit";

describe("daily Claude limit", () => {
  it("has no limit for emails on ALLOWED_EMAILS", () => {
    expect(dailyAiLimit("Neta@Example.com", "neta@example.com, friend@example.com")).toBeNull();
  });

  it("limits everyone else", () => {
    expect(dailyAiLimit("stranger@example.com", "neta@example.com")).toBe(DAILY_AI_LIMIT);
    expect(dailyAiLimit("stranger@example.com", undefined)).toBe(DAILY_AI_LIMIT);
  });

  it("allows up to the limit, including the last one", () => {
    expect(withinLimit(DAILY_AI_LIMIT, DAILY_AI_LIMIT)).toBe(true);
    expect(withinLimit(DAILY_AI_LIMIT + 1, DAILY_AI_LIMIT)).toBe(false);
    expect(withinLimit(999, null)).toBe(true);
  });
});
