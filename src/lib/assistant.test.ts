import { describe, expect, it } from "vitest";
import { assistantSystem, parseProposal, turnsForApi, type ChatMessage } from "@/lib/assistant";
import { makeJob } from "@/lib/test-data";
import type { TrackerData } from "@/lib/types";

const job = makeJob({
  id: "j1",
  company: "מנדיי",
  role: "Full Stack",
  status: "APPLIED",
  contactName: "דנה",
  phone: "054-5551234",
  email: "dana@monday.example",
  notes: "הצוות קטן",
  events: [{ id: "1", kind: "STATUS", status: "APPLIED", text: "נוסף: הוגש", createdAt: "2026-12-01T10:00:00.000Z" }],
});
const data: TrackerData = { jobs: [job], answers: [], interviews: [], cvs: [], contacts: [], weeklyGoal: 10 };

describe("assistant", () => {
  it("knows the jobs, but never the phone or the email", () => {
    const system = assistantSystem(data, "2026-12-20", "נטע");
    expect(system).toContain('<job id="j1">');
    expect(system).toContain("company: מנדיי");
    expect(system).toContain("recruiter: דנה");
    expect(system).toContain("status: הוגש (since 2026-12-01)");
    expect(system).toContain("Today is 2026-12-20");
    expect(system).not.toContain("5551234");
    expect(system).not.toContain("dana@");
  });

  it("calls the user by their first name, or by none", () => {
    expect(assistantSystem(data, "2026-12-20", "נטע")).toContain("personal assistant of נטע");
    const nameless = assistantSystem(data, "2026-12-20", "");
    expect(nameless).toContain("personal assistant of the user");
    expect(nameless).toContain("wording without gender");
  });

  it("accepts a suggestion only for her own job and a real status", () => {
    const input = { job_id: "j1", status: "INTERVIEW", note: "מייל מדנה: ראיון ב-24.12", reason: "הזמנה לראיון" };
    expect(parseProposal(input, ["j1"])).toEqual({ jobId: "j1", status: "INTERVIEW", note: "מייל מדנה: ראיון ב-24.12", reason: "הזמנה לראיון" });
    expect(parseProposal({ ...input, job_id: "someone-else" }, ["j1"])).toBeNull();
    expect(parseProposal({ ...input, status: "HIRED" }, ["j1"])).toBeNull();
    expect(parseProposal("nonsense", ["j1"])).toBeNull();
  });

  it("sends the conversation as text, with the suggestions and what she decided", () => {
    const messages: ChatMessage[] = [
      { id: "a", role: "assistant", parts: [{ type: "text", text: "שלום" }] },
      { id: "b", role: "user", parts: [{ type: "text", text: "הנה מייל" }] },
      {
        id: "c",
        role: "assistant",
        parts: [
          { type: "text", text: "זו הזמנה לראיון." },
          { type: "proposal", jobId: "j1", status: "INTERVIEW", note: "", reason: "", state: "accepted" },
        ],
      },
    ];
    const turns = turnsForApi(messages, [job]);
    // Starts with one of the user's messages.
    expect(turns[0]).toEqual({ role: "user", text: "הנה מייל" });
    expect(turns[1].text).toContain('הצעתי לעדכן את מנדיי ל"ראיונות". אושר ועודכן.');
  });

  it("keeps only the last turns", () => {
    const many: ChatMessage[] = Array.from({ length: 50 }, (_, i) => ({
      id: String(i),
      role: i % 2 ? "assistant" : "user",
      parts: [{ type: "text", text: `הודעה ${i}` }],
    }));
    const turns = turnsForApi(many, []);
    expect(turns.length).toBeLessThanOrEqual(30);
    expect(turns[0].role).toBe("user");
    expect(turns.at(-1)?.text).toBe("הודעה 49");
  });
});
