import { describe, expect, it } from "vitest";
import { isAdmin } from "@/lib/admin";

describe("isAdmin", () => {
  it("is true only for an email on the list, case ignored", () => {
    expect(isAdmin("Neta@Example.com", "neta@example.com, other@example.com")).toBe(true);
    expect(isAdmin("someone@example.com", "neta@example.com")).toBe(false);
  });

  it("is false for everyone when the list is not set", () => {
    expect(isAdmin("neta@example.com", undefined)).toBe(false);
    expect(isAdmin("neta@example.com", "")).toBe(false);
  });
});
