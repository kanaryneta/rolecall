import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { JobStatus } from "@/generated/prisma/enums";
import type { Day } from "@/lib/dates";
import { STATUS_VALUES, STATUSES, statusInfo } from "@/lib/statuses";
import type { TrackerData } from "@/lib/types";

// The personal assistant: the chat bubble at the bottom of every page.
// Pure functions (tested in assistant.test.ts): what she knows about the
// jobs, the one tool she has (suggesting a status change, which the user approves
// with a button), and the conversation as it goes to Claude. The API call is
// in src/app/api/assistant/route.ts, the chat window in
// src/components/assistant.tsx.

// ---------- the conversation, as the browser keeps it ----------

export type Proposal = {
  jobId: string;
  status: JobStatus;
  // One line for the job's timeline, e.g. "מייל מדנה: הזמנה לראיון ב-24.12".
  note: string;
  // Why, in a few words, shown on the suggestion.
  reason: string;
};
export type ProposalState = "pending" | "accepted" | "declined";

export type ChatPart = { type: "text"; text: string } | ({ type: "proposal"; state: ProposalState } & Proposal);
export type ChatMessage = { id: string; role: "user" | "assistant"; parts: ChatPart[] };

// What the server streams back, one JSON object per line.
export type ChatEvent =
  | { t: "seen" } // the message reached the assistant
  | { t: "typing" } // she is writing (again, after a suggestion)
  | { t: "text"; v: string }
  | ({ t: "proposal" } & Proposal)
  | { t: "error"; v: string };

export const MAX_TURNS = 30;
const MAX_TEXT = 20_000;

export const chatBodySchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(MAX_TEXT) }))
    .min(1)
    .max(MAX_TURNS),
});
export type ChatTurn = z.infer<typeof chatBodySchema>["messages"][number];

// The browser's messages as plain text turns for Claude: the last MAX_TURNS,
// starting with one of the user's, the suggestions written out with what
// was decided, so the assistant remembers them.
export function turnsForApi(messages: ChatMessage[], jobs: Pick<TrackerData["jobs"][number], "id" | "company">[]): ChatTurn[] {
  const decided = { pending: "עוד לא הוחלט", accepted: "אושר ועודכן", declined: "לא אושר" };
  const turns = messages
    .map((m) => ({
      role: m.role,
      text: m.parts
        .map((p) => {
          if (p.type === "text") return p.text;
          const company = jobs.find((j) => j.id === p.jobId)?.company ?? p.jobId;
          return `[הצעתי לעדכן את ${company} ל"${statusInfo(p.status).label}". ${decided[p.state]}.]`;
        })
        .join("\n")
        .trim()
        .slice(0, MAX_TEXT),
    }))
    .filter((t) => t.text);
  const recent = turns.slice(-MAX_TURNS);
  const first = recent.findIndex((t) => t.role === "user");
  return first === -1 ? [] : recent.slice(first);
}

// ---------- what she knows ----------

const clip = (text: string, max: number) => {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max)}…` : t;
};

// Every job, short. Never the phone number or the email address.
export function jobsForAssistant(data: TrackerData) {
  return data.jobs
    .map((j) => {
      const lines = [
        `<job id="${j.id}">`,
        `company: ${j.company}`,
        j.role && `role: ${j.role}`,
        `status: ${statusInfo(j.status).label} (since ${j.statusSince})`,
        j.appliedOn && `applied: ${j.appliedOn}`,
        j.contactName && `recruiter: ${j.contactName}`,
        j.source && `source: ${j.source}`,
        j.cvName && `cv: ${j.cvName}`,
        j.location && `location: ${[j.location, j.workModel].filter(Boolean).join(", ")}`,
        j.salary && `salary said: ${j.salary}`,
        j.nextStep && `next step: ${j.nextStep}${j.nextDate ? ` on ${j.nextDate}${j.nextTime ? ` ${j.nextTime}` : ""}` : ""}`,
        j.description && `about: ${clip(j.description, 300)}`,
        j.fit && `fit: ${clip(j.fit, 200)}`,
        j.notes && `notes: ${clip(j.notes, 300)}`,
        j.learned && `lessons: ${clip(j.learned, 200)}`,
        j.events.length > 0 &&
          `timeline (newest first):\n${j.events
            .slice(0, 4)
            .map((e) => `- ${e.createdAt.slice(0, 10)}: ${clip(e.text, 160)}`)
            .join("\n")}`,
        `</job>`,
      ];
      return lines.filter(Boolean).join("\n");
    })
    .join("\n");
}

// firstName: what the user is called (firstName() in src/lib/names.ts), or
// "" when there is no name, and then she doesn't use one.
export function assistantSystem(data: TrackerData, today: Day, firstName: string) {
  const user = firstName || "the user";
  const address = firstName
    ? `call them ${firstName} now and then, and use the Hebrew forms that fit the name (feminine for a woman's name, masculine for a man's); if the name doesn't tell, use plural or wording without gender`
    : "use plural or wording without gender when addressing the user";
  return `You are the personal assistant of ${user} in their job-search tracker ("RoleCall"). ${user} is looking for a job in Israel. They talk to you in a small chat window, often from a phone.

How to talk:
- Write in Hebrew. You are a woman: use feminine forms for yourself. When addressing ${user}: ${address}.
- Like a chat message: short (2 to 6 lines), warm and practical. Plain text, no Markdown symbols such as ** or #. Use "- " for a short list.
- Use only the facts below and what ${user} tells you. If something isn't in the tracker, say so; don't invent jobs, dates or names.

What you help with: what to work on, which applications are waiting for an answer, getting ready for a call, how to answer a recruiter, salary and decisions. When ${user} pastes an email or a message from a recruiter or a company:
1. Find the job it belongs to (by company, role or recruiter name). If none matches, say so and suggest adding it with "משרה חדשה".
2. Say in one or two lines what the message means.
3. If it changes where the process stands, call propose_status_change. ${user} decides: they get a button. Never say the status was changed; say you suggested it.
An automatic "we received your application" is not an answer: no change. A rejection, however polite, is "נדחה". An invitation to a phone call is "שיחת סינון", to an interview "ראיונות", a home assignment "מטלת בית", an offer "הצעה". If the message isn't clear, ask instead of suggesting.

Today is ${today}.
Statuses, in order: ${STATUSES.map((s) => `${s.value} = ${s.label}`).join(", ")}.
Weekly goal: ${data.weeklyGoal} applications.
CV versions: ${data.cvs.map((c) => c.name).join(", ") || "(none)"}.
Prepared answers they have: ${data.answers.filter((a) => !a.fromInterview).map((a) => a.question).join(" | ") || "(none)"}.

<jobs count="${data.jobs.length}">
${jobsForAssistant(data) || "(no jobs yet)"}
</jobs>`;
}

// ---------- the tool ----------

export const PROPOSE_TOOL = {
  name: "propose_status_change",
  description:
    "Suggest changing a job's status, after a message from a recruiter or company shows the process moved. The user sees the suggestion with a button and decides; nothing changes until they approve. One call per job.",
  input_schema: {
    type: "object",
    properties: {
      job_id: { type: "string", description: "The id of the job, from <job id=...>." },
      status: { type: "string", enum: STATUS_VALUES, description: "The new status." },
      note: {
        type: "string",
        description: 'One short Hebrew line for the job\'s timeline: who wrote and what, with a date if there is one. E.g. "מייל מדנה: הזמנה לראיון ב-24.12".',
      },
      reason: { type: "string", description: "Why, in a few Hebrew words, shown on the suggestion." },
    },
    required: ["job_id", "status", "note", "reason"],
    additionalProperties: false,
  },
  strict: true,
} satisfies Anthropic.Beta.BetaTool;

const proposalInput = z.object({
  job_id: z.string().min(1).max(40),
  status: z.enum(STATUS_VALUES),
  note: z.string().trim().max(300),
  reason: z.string().trim().max(300),
});

// The tool's input, checked: a known job of hers and a real status.
export function parseProposal(input: unknown, jobIds: string[]): Proposal | null {
  const parsed = proposalInput.safeParse(input);
  if (!parsed.success || !jobIds.includes(parsed.data.job_id)) return null;
  const { job_id, status, note, reason } = parsed.data;
  return { jobId: job_id, status, note, reason };
}
