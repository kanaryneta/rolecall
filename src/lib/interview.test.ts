import { describe, expect, it } from "vitest";
import { DONT_KNOW, exchanges, feedbackPrompt, interviewBodySchema, interviewerSystem, parseFeedback, readFeedback, type FeedbackWire, type Turn } from "@/lib/interview";
import { makeJob } from "@/lib/test-data";

const job = makeJob({ company: "מנדיי", role: "Full Stack", phone: "054-5551234", email: "dana@example.com", research: "גייסו כסף" });

const turns: Turn[] = [
  { role: "interviewer", text: "היי! מה זה closure?" },
  { role: "me", text: "פונקציה שזוכרת משתנים" },
  { role: "interviewer", text: "ומה זה index?" },
  { role: "me", text: DONT_KNOW.he },
  { role: "interviewer", text: "למה אצלנו?" },
];

const q = (number: number, more: Partial<FeedbackWire["questions"][number]> = {}) => ({
  number, question: `שאלה ${number}`, level: "known" as const, missing: "", better: `תשובה ${number}`, sameAs: 0, ...more,
});
const raw = (questions: FeedbackWire["questions"]): FeedbackWire => ({ summary: " היה טוב ", good: [], improve: [], questions });

describe("the conversation", () => {
  it("leaves out a last question that wasn't answered", () => {
    expect(exchanges(turns).map((e) => e.question)).toEqual(["היי! מה זה closure?", "ומה זה index?"]);
  });

  it("must start with the interviewer and take turns", () => {
    const body = { jobId: null, kind: "pro", lang: "he" };
    expect(interviewBodySchema.safeParse({ ...body, turns }).success).toBe(true);
    expect(interviewBodySchema.safeParse({ ...body, turns: turns.slice(1) }).success).toBe(false);
    expect(interviewBodySchema.safeParse({ ...body, turns: [turns[0], turns[2]] }).success).toBe(false);
  });
});

describe("the prompts", () => {
  it("never send the phone number or the email", () => {
    for (const prompt of [interviewerSystem(job, "pro", "he", []), feedbackPrompt(job, "pro", "he", turns, [])]) {
      expect(prompt).toContain("מנדיי");
      expect(prompt).toContain("גייסו כסף");
      expect(prompt).not.toContain("5551234");
      expect(prompt).not.toContain("dana@");
    }
  });

  it("give only the professional interview its mix of questions", () => {
    expect(interviewerSystem(job, "pro", "he", [])).toContain("4 about the job's requirements");
    expect(interviewerSystem(job, "personal", "he", [])).not.toContain("The mix");
  });

  it("bring back questions that went badly", () => {
    expect(interviewerSystem(null, "screen", "en", ["מה זה index?"])).toContain("- מה זה index?");
  });
});

describe("readFeedback", () => {
  it("adds new questions, and hides under an open job the ones not known yet", () => {
    const { feedback, add, update } = readFeedback(raw([q(1), q(2, { level: "half" })]), turns, "he", []);
    expect(add).toEqual([
      { question: "שאלה 1", answer: "תשובה 1", level: "KNOWN", fromInterview: true },
      // "לא יודע/ת" counts as not known, though Claude said half.
      { question: "שאלה 2", answer: "תשובה 2", level: "UNKNOWN", fromInterview: true },
    ]);
    expect(update).toEqual([]);
    expect(feedback.summary).toBe("היה טוב");
    expect(feedback.questions[0].answer).toBe("פונקציה שזוכרת משתנים");
    expect(parseFeedback(feedback)).toEqual(feedback);
  });

  it("only marks a question that is already in the list, and never replaces its answer", () => {
    const existing = [{ id: "a", answer: "התשובה שלי" }, { id: "b", answer: "" }];
    const { add, update } = readFeedback(raw([q(1, { sameAs: 1 }), q(2, { sameAs: 2 })]), turns, "he", existing);
    expect(add).toEqual([]);
    expect(update).toEqual([{ id: "a", level: "KNOWN" }, { id: "b", level: "UNKNOWN", answer: "תשובה 2" }]);
  });

  it("skips what Claude left out, and a number that isn't in the list", () => {
    const { feedback, add } = readFeedback(raw([q(2, { sameAs: 9 }), q(7)]), turns, "he", []);
    expect(feedback.questions).toHaveLength(1);
    expect(add).toHaveLength(1);
  });
});

describe("parseFeedback", () => {
  it("rejects anything else", () => {
    expect(parseFeedback(null)).toBeNull();
    expect(parseFeedback({ summary: "x" })).toBeNull();
  });
});
