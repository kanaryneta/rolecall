import { describe, expect, it } from "vitest";
import { OPEN_AT, rowOffset, staysOpen } from "./swipe-delete";

describe("rowOffset", () => {
  it("follows the finger to the right and never goes left of its place", () => {
    expect(rowOffset(30, false)).toBe(30);
    expect(rowOffset(-30, false)).toBe(0);
  });
  it("starts from the open place when the row was open", () => {
    expect(rowOffset(0, true)).toBe(OPEN_AT);
    expect(rowOffset(-20, true)).toBe(OPEN_AT - 20);
    expect(rowOffset(-200, true)).toBe(0);
  });
});

describe("staysOpen", () => {
  it("opens from half the way", () => {
    expect(staysOpen(OPEN_AT / 2 - 1)).toBe(false);
    expect(staysOpen(OPEN_AT / 2)).toBe(true);
    expect(staysOpen(400)).toBe(true);
  });
});
