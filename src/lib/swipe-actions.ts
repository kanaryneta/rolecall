// The numbers behind swiping a row (src/components/swipe-actions.tsx),
// measured on the iPhone's Contacts in Hebrew. Right (above 0) shows the red
// bin on the left; left (under 0) shows the green ✓ on the right.

// Where an open row rests: a 50px circle with 10px on each side.
export const OPEN_AT = 70;
// From here on the button shows; before it there is no room for it.
export const SHOW_AT = 42;

export type Side = "delete" | "done";

// How far the row is while the finger moves. An open row only closes: one
// swipe never crosses to the other button. Without a ✓ it never goes left.
export function rowOffset(moved: number, open: Side | null, hasDone: boolean): number {
  if (open === "delete") return Math.max(0, OPEN_AT + moved);
  if (open === "done") return Math.min(0, moved - OPEN_AT);
  return hasDone ? moved : Math.max(0, moved);
}

// Letting go: open from half the way, otherwise back to its place. However
// far it went, it never acts by itself: only a tap on the button does.
export function sideAfter(offset: number): Side | null {
  if (Math.abs(offset) < OPEN_AT / 2) return null;
  return offset > 0 ? "delete" : "done";
}
