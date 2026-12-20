import { describe, expect, it } from "vitest";
import { firstName } from "@/lib/names";

describe("firstName", () => {
  it("takes the first word of the full name", () => {
    expect(firstName("נטע כנרי")).toBe("נטע");
    expect(firstName("  Neta   Kanary ")).toBe("Neta");
    expect(firstName("נטע")).toBe("נטע");
  });

  it("is empty without a name", () => {
    expect(firstName("")).toBe("");
    expect(firstName("   ")).toBe("");
    expect(firstName(null)).toBe("");
  });
});
