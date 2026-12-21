import { describe, expect, it } from "vitest";
import { mailPrompt, prepPrompt, researchPrompt, splitWebsite } from "@/lib/ai-prompts";
import { makeJob } from "@/lib/test-data";

const job = makeJob({
  company: "מנדיי",
  role: "Full Stack",
  status: "INTERVIEW",
  salary: "25K",
  notes: "דנה אמרה שהצוות קטן",
  phone: "054-5551234",
  events: [
    { id: "2", kind: "NOTE", status: null, text: "שיחה שנייה", createdAt: "2026-12-10T10:00:00.000Z" },
    { id: "1", kind: "STATUS", status: "APPLIED", text: "נוסף: הוגש", createdAt: "2026-12-01T10:00:00.000Z" },
  ],
});

describe("AI prompts", () => {
  it("sends web search only the company and the role", () => {
    const prompt = researchPrompt(job);
    expect(prompt).toContain("מנדיי");
    expect(prompt).not.toContain("25K");
    expect(prompt).not.toContain("דנה");
  });

  it("gives the prep the salary, notes, lessons and the timeline oldest first", () => {
    const prompt = prepPrompt(job, ["לחזור על SQL"]);
    expect(prompt).toContain("salary: 25K");
    expect(prompt).toContain("status: ראיונות");
    expect(prompt).toContain("- לחזור על SQL");
    expect(prompt.indexOf("נוסף: הוגש")).toBeLessThan(prompt.indexOf("שיחה שנייה"));
  });

  it("asks for questions about the company itself, built on the research", () => {
    expect(researchPrompt(job)).toContain("שאלות שמראות שחקרתי");
    const prep = prepPrompt(makeJob({ ...job, research: "גייסו 50 מיליון דולר" }), []);
    expect(prep).toContain("שאלות על החברה שמראות שחקרתי");
    expect(prep).toContain("research: גייסו 50 מיליון דולר");
  });

  it("takes the company's website off the end of the research", () => {
    expect(splitWebsite("מה החברה עושה\n- תוכנה\n\nWEBSITE: https://monday.com")).toEqual({
      text: "מה החברה עושה\n- תוכנה",
      website: "https://monday.com",
    });
    expect(splitWebsite("טקסט\nWEBSITE: none")).toEqual({ text: "טקסט", website: "" });
    expect(splitWebsite("טקסט\nWEBSITE: javascript:alert(1)").website).toBe("");
    expect(splitWebsite("עוד נכתב… WEBSITE")).toEqual({ text: "עוד נכתב… WEBSITE", website: "" });
    expect(splitWebsite("רק טקסט")).toEqual({ text: "רק טקסט", website: "" });
  });

  it("never sends the phone number", () => {
    expect(prepPrompt(job, [])).not.toContain("5551234");
    expect(mailPrompt(job, "thanks")).not.toContain("5551234");
  });

  it("signs the mail with the full name, or a placeholder for a guest", () => {
    expect(mailPrompt(job, "thanks", "  נטע   כנרי ")).toContain("<sender>נטע כנרי</sender>");
    expect(mailPrompt(job, "thanks", "")).toContain("[השם שלי]");
    expect(mailPrompt(job, "thanks", "")).not.toContain("<sender>");
  });
});
