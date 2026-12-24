import { describe, expect, it } from "vitest";
import { answersOf, makeRound, marked, missed, mixed, newQuestionsPrompt, readNewQuestions, spread, topicsOf, undone, weakOnes } from "@/lib/practice";
import type { AnswerView, InterviewView } from "@/lib/types";

const a = (id: string, more: Partial<AnswerView> = {}): AnswerView => ({
  id, question: `שאלה ${id}`, answer: "תשובה", starred: false, hidden: false, level: "KNOWN", fromInterview: true, topic: "", hint: "", ...more,
});
const ids = (list: AnswerView[]) => list.map((x) => x.id);

describe("what to practice", () => {
  it("takes what went badly or partly, and not what was never marked", () => {
    expect(ids(weakOnes([a("1"), a("2", { level: "HALF" }), a("3", { level: "UNKNOWN" }), a("4", { level: null })]))).toEqual(["2", "3"]);
  });

  it("puts the fullest topic first, and no topic last", () => {
    const topics = topicsOf([a("1"), a("2"), a("3"), a("4", { topic: "React" }), a("5", { topic: "SQL" }), a("6", { topic: "SQL" })]);
    expect(topics.map((t) => [t.name, t.questions.length])).toEqual([["SQL", 2], ["React", 1], ["", 3]]);
  });

  it("finds an interview's questions by id, and in older feedback by the text", () => {
    const q = { answer: "", level: "KNOWN" as const, missing: "", better: "" };
    const interview: InterviewView = {
      id: "i", kind: "pro", company: "", role: "", day: "2026-12-24",
      feedback: { summary: "", good: [], improve: [], questions: [{ ...q, question: "נערכה", answerId: "1" }, { ...q, question: "שאלה 2" }, { ...q, question: "שאלה 3", answerId: "gone" }] },
    };
    expect(ids(answersOf(interview, [a("1"), a("2"), a("3")]))).toEqual(["1", "2"]);
  });

  it("keeps questions of one topic apart", () => {
    expect(ids(spread([a("1", { topic: "x" }), a("2", { topic: "x" }), a("3", { topic: "y" })]))).toEqual(["1", "3", "2"]);
  });

  it("mixes 5 new questions with 5 of the others, only ones with an answer", () => {
    const fresh = Array.from({ length: 7 }, (_, i) => a(`n${i}`, { level: null }));
    const mine = Array.from({ length: 8 }, (_, i) => a(`m${i}`, { fromInterview: false, level: null }));
    const list = ids(mixed([...fresh, ...mine, a("empty", { answer: "" })]));
    expect(list.filter((id) => id[0] === "n")).toHaveLength(5);
    expect(list.filter((id) => id[0] === "m")).toHaveLength(5);
  });
});

describe("a round", () => {
  const twelve = Array.from({ length: 12 }, (_, i) => `${i}`);

  it("has up to 10 cards, and keeps the rest for the next one", () => {
    const round = makeRound(twelve);
    expect(round.cards).toHaveLength(10);
    expect(round.rest).toEqual(["10", "11"]);
  });

  it("goes back one card, with the mark it had before", () => {
    const round = marked(makeRound(["x", "y"]), "HALF", "KNOWN");
    expect(round).toMatchObject({ at: 1, log: [{ before: "HALF", level: "KNOWN" }] });
    expect(undone(round)).toEqual(makeRound(["x", "y"]));
    expect(undone(undone(round)).at).toBe(0);
  });

  it("goes over what wasn't fully known, before the rest", () => {
    const done = marked(marked(marked(makeRound(["x", "y", "z"]), null, "KNOWN"), null, "HALF"), null, "UNKNOWN");
    expect(missed(done)).toEqual(["y", "z"]);
    expect(makeRound(missed(done), ["w"])).toMatchObject({ cards: ["y", "z"], rest: ["w"] });
  });
});

describe("new questions", () => {
  it("ask for the open jobs' roles and the topics that went badly", () => {
    const prompt = newQuestionsPrompt(
      [{ role: "Backend", status: "APPLIED" }, { role: "QA", status: "REJECTED" }],
      [{ question: "מה זה index?", topic: "מסדי נתונים", level: "UNKNOWN" }, { question: "מה זה hook?", topic: "React", level: "KNOWN" }],
    );
    expect(prompt).toContain("<roles>\nBackend\n</roles>");
    expect(prompt).toContain("<topics_that_went_badly>\nמסדי נתונים\n</topics_that_went_badly>");
    expect(prompt).toContain("- מה זה hook?");
  });

  it("are saved without empty ones and ones that are already there", () => {
    const q = (question: string, answer = "כן") => ({ question, answer, topic: " SQL ", hint: "רמז" });
    const rows = readNewQuestions({ questions: [q("א"), q("ב"), q("ב"), q("ג", " ")] }, ["א"]);
    expect(rows).toEqual([{ question: "ב", answer: "כן", topic: "SQL", hint: "רמז", fromInterview: true }]);
  });
});
