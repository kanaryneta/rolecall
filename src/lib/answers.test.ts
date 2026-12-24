import { describe, expect, it } from "vitest";
import { orderAnswers, splitAnswers } from "@/lib/answers";
import type { AnswerView } from "@/lib/types";

const a = (id: string, flags: Partial<AnswerView> = {}): AnswerView => ({ id, question: id, answer: "", starred: false, hidden: false, level: null, fromInterview: false, topic: "", hint: "", ...flags });

describe("orderAnswers", () => {
  it("puts starred answers first and keeps the written order otherwise", () => {
    const { shown } = orderAnswers([a("1"), a("2", { starred: true }), a("3"), a("4", { starred: true })]);
    expect(shown.map((x) => x.id)).toEqual(["2", "4", "1", "3"]);
  });

  it("keeps hidden answers apart", () => {
    const { shown, hidden } = orderAnswers([a("1"), a("2", { hidden: true }), a("3", { hidden: true, starred: true })]);
    expect(shown.map((x) => x.id)).toEqual(["1"]);
    expect(hidden.map((x) => x.id)).toEqual(["3", "2"]);
  });
});

describe("splitAnswers", () => {
  it("keeps the questions from practice interviews apart from the ones written by hand", () => {
    const { ready, practice } = splitAnswers([a("1"), a("2", { fromInterview: true, level: "KNOWN" }), a("3", { level: "HALF" })]);
    expect(ready.map((x) => x.id)).toEqual(["1", "3"]);
    expect(practice.map((x) => x.id)).toEqual(["2"]);
  });
});
