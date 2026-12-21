import { describe, expect, it } from "vitest";
import { contactHue, contactLetter, groupByLetter, initials, sortContacts } from "@/lib/contacts";
import { makeContact } from "@/lib/test-data";

const names = (list: { name: string }[]) => list.map((c) => c.name);
const contacts = [
  makeContact({ id: "1", name: "רון כהן", updatedAt: "2026-12-05T10:00:00.000Z" }),
  makeContact({ id: "2", name: "dana", updatedAt: "2026-12-09T10:00:00.000Z" }),
  makeContact({ id: "3", name: "054", updatedAt: "2026-12-01T10:00:00.000Z" }),
  makeContact({ id: "4", name: "אורית", updatedAt: "2026-12-07T10:00:00.000Z" }),
  makeContact({ id: "5", name: "Adam", updatedAt: "2026-12-02T10:00:00.000Z" }),
  makeContact({ id: "6", name: "אבי", updatedAt: "2026-12-03T10:00:00.000Z" }),
];

describe("the contacts' order", () => {
  it("by name: Hebrew, then English (any case), then the rest", () => {
    expect(names(sortContacts(contacts, "name"))).toEqual(["אבי", "אורית", "רון כהן", "Adam", "dana", "054"]);
  });

  it("by last edited, newest first", () => {
    expect(names(sortContacts(contacts, "recent"))).toEqual(["dana", "אורית", "רון כהן", "אבי", "Adam", "054"]);
  });

  it("cuts the alphabetical list into letters", () => {
    expect(groupByLetter(contacts).map((g) => [g.letter, g.contacts.length])).toEqual([["א", 2], ["ר", 1], ["A", 1], ["D", 1], ["#", 1]]);
  });
});

describe("a contact's letter and picture", () => {
  it("ignores spaces before the name", () => {
    expect(contactLetter("  מיכל")).toBe("מ");
    expect(contactLetter("")).toBe("#");
  });

  it("takes the first letters of the first and last names", () => {
    expect(initials("מיכל לוי")).toBe("מל");
    expect(initials("Dana van Dyk")).toBe("DD");
    expect(initials("רון")).toBe("ר");
    expect(initials(" ")).toBe("");
  });

  it("keeps the same color for the same name", () => {
    expect(contactHue("מיכל לוי")).toBe(contactHue(" מיכל לוי "));
  });
});
