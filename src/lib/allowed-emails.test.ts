import { describe, expect, it } from "vitest";
import { isAllowedEmail, parseAllowedEmails } from "@/lib/allowed-emails";

describe("allowed emails", () => {
  it("reads a comma-separated list, ignoring spaces and case", () => {
    const allowed = parseAllowedEmails(" Neta@Example.com, friend@example.com ,");
    expect(allowed).toEqual(["neta@example.com", "friend@example.com"]);
    expect(isAllowedEmail("NETA@example.com", allowed)).toBe(true);
    expect(isAllowedEmail("stranger@example.com", allowed)).toBe(false);
  });

  it("allows no one when the list is missing or empty", () => {
    expect(isAllowedEmail("neta@example.com", parseAllowedEmails(undefined))).toBe(false);
    expect(isAllowedEmail("", parseAllowedEmails(""))).toBe(false);
  });
});
