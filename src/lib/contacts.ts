import type { ContactView } from "@/lib/types";

// The contacts page (src/components/contacts.tsx): its two orders, the letters
// of the alphabetical one, and each contact's round picture.

// The page has its own search only when the list is long enough to scroll
// (Neta, 22.12.2026): with a few contacts everyone is seen at a glance.
export const SEARCH_ABOVE = 8;

export type ContactOrder = "name" | "recent";

const compareNames = (a: string, b: string) => a.localeCompare(b, "he", { sensitivity: "base", numeric: true });

// "name": א to ת, then A to Z, then the rest. "recent": last edited first.
export function sortContacts<T extends Pick<ContactView, "name" | "updatedAt">>(contacts: T[], order: ContactOrder): T[] {
  return [...contacts].sort((a, b) =>
    order === "recent"
      ? b.updatedAt.localeCompare(a.updatedAt) || compareNames(a.name, b.name)
      : script(a.name) - script(b.name) || compareNames(a.name.trim(), b.name.trim()),
  );
}

// The letter a name is listed under; "#" for a digit, a sign or no name.
export function contactLetter(name: string): string {
  const first = name.trim().charAt(0).toUpperCase();
  return /[א-תA-Z]/.test(first) ? first : "#";
}

const script = (name: string) => {
  const letter = contactLetter(name);
  return letter === "#" ? 2 : letter >= "א" ? 0 : 1;
};

// The alphabetical list, cut into its letters.
export function groupByLetter<T extends Pick<ContactView, "name" | "updatedAt">>(contacts: T[]) {
  const groups: { letter: string; contacts: T[] }[] = [];
  for (const contact of sortContacts(contacts, "name")) {
    const letter = contactLetter(contact.name);
    const last = groups[groups.length - 1];
    if (last?.letter === letter) last.contacts.push(contact);
    else groups.push({ letter, contacts: [contact] });
  }
  return groups;
}

// "מיכל לוי" -> "מל", for the round picture.
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters.map((w) => [...w][0].toUpperCase()).join("");
}

// A color (hue) that stays the same for the same name.
const HUES = [210, 265, 330, 20, 150, 185];
export function contactHue(name: string): number {
  let sum = 0;
  for (const c of name.trim()) sum = (sum * 31 + c.codePointAt(0)!) % 100_003;
  return HUES[sum % HUES.length];
}
