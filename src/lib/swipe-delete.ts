// The numbers behind swiping a contact away (src/components/swipe-delete.tsx),
// measured on the iPhone's Contacts in Hebrew: the row moves right, and the
// red circle appears on its left.

// Where an open row rests: a 50px circle with 10px on each side.
export const OPEN_AT = 70;
// From here on the red button shows; before it there is no room for it.
export const SHOW_AT = 42;

// How far the row is while the finger moves. Never left of its place.
export function rowOffset(moved: number, wasOpen: boolean): number {
  return Math.max(0, (wasOpen ? OPEN_AT : 0) + moved);
}

// Letting go: open from half the way, otherwise back to its place. However
// far it went, it never deletes by itself: only the button does, and it asks.
export function staysOpen(offset: number): boolean {
  return offset >= OPEN_AT / 2;
}
