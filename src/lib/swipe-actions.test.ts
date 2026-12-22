import { describe, expect, it } from "vitest";
import { OPEN_AT, rowOffset, sideAfter } from "./swipe-actions";

describe("rowOffset", () => {
  it("follows the finger both ways when there is a ✓", () => {
    expect(rowOffset(30, null, true)).toBe(30);
    expect(rowOffset(-30, null, true)).toBe(-30);
  });
  it("never goes left without a ✓", () => {
    expect(rowOffset(30, null, false)).toBe(30);
    expect(rowOffset(-30, null, false)).toBe(0);
  });
  it("starts from the open place, and only closes", () => {
    expect(rowOffset(-20, "delete", true)).toBe(OPEN_AT - 20);
    expect(rowOffset(-200, "delete", true)).toBe(0);
    expect(rowOffset(20, "done", true)).toBe(20 - OPEN_AT);
    expect(rowOffset(200, "done", true)).toBe(0);
  });
});

describe("sideAfter", () => {
  it("opens from half the way, on the side it was moved to", () => {
    expect(sideAfter(OPEN_AT / 2 - 1)).toBe(null);
    expect(sideAfter(1 - OPEN_AT / 2)).toBe(null);
    expect(sideAfter(OPEN_AT / 2)).toBe("delete");
    expect(sideAfter(-OPEN_AT / 2)).toBe("done");
    expect(sideAfter(400)).toBe("delete");
  });
});
