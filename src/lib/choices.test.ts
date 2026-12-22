import { describe, expect, it } from "vitest";
import { choicesText, parseChoices } from "@/lib/choices";

describe("choices kept on the device", () => {
  it("reads back what was written to the cookie", () => {
    const choices = { "jobs-view": "grid", "week-days": "7", "contacts-order": "recent" } as const;
    expect(parseChoices(choicesText(choices))).toEqual(choices);
  });

  it("ignores a missing cookie, unknown keys and unknown values", () => {
    expect(parseChoices(undefined)).toEqual({});
    expect(parseChoices("jobs-view=pink&x=1&week-days=3")).toEqual({ "week-days": "3" });
    expect(parseChoices("%%%")).toEqual({});
  });
});
