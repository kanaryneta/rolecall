import { statusInfo } from "@/lib/statuses";
import type { JobView } from "@/lib/types";

// The prompts behind the Claude buttons. Pure functions (tested in
// ai-prompts.test.ts); the API call itself is in src/app/api/ai/[kind]/route.ts.

export const MAIL_TYPES = {
  follow: { label: "מייל מעקב אחרי הגשה", ask: "a short, polite follow-up email about an application sent a while ago, asking about its status" },
  thanks: { label: "מייל תודה אחרי ראיון", ask: "a short thank-you email after an interview, mentioning one specific thing from the notes if there is one" },
  after: { label: "בירור סטטוס אחרי ראיון", ask: "a short, polite email asking where the process stands after an interview" },
  decline: { label: "ויתור מנומס על המשרה", ask: "a short, polite email withdrawing from the process while keeping the door open" },
} as const;

export type MailType = keyof typeof MAIL_TYPES;

const HEBREW_STYLE =
  "Write in Hebrew. Plain text only: short headings on their own line and '- ' bullets, no Markdown symbols such as ** or #. Gender-neutral wording.";

export function facts(job: JobView, keys: (keyof JobView)[]) {
  return keys
    .map((k) => {
      const v = k === "status" ? statusInfo(job.status).label : job[k];
      return typeof v === "string" && v.trim() ? `${k}: ${v.trim()}` : "";
    })
    .filter(Boolean)
    .join("\n");
}

const history = (job: JobView) =>
  [...job.events]
    .reverse()
    .map((e) => `- ${e.createdAt.slice(0, 10)}: ${e.text}`)
    .join("\n") || "(none)";

export function fillPrompt(posting: string) {
  return `Below is an Israeli job posting, or a message from a recruiter. Pull out the details for a job-application tracker.
Leave a field as "" when the text doesn't say it; don't guess. workModel is one of "משרד", "היברידי", "מהבית" or "".
website: the company's own home page, only if the text gives its address (not a job board or LinkedIn).
description: in Hebrew, two lines about the role, then the main requirements as short "- " lines.

<posting>
${posting}
</posting>`;
}

export function prepPrompt(job: JobView, lessons: string[]) {
  return `Help a job candidate get ready for a phone call or an interview about this job. ${HEBREW_STYLE} Short and practical.
Sections:
תזכורת ב-20 שניות: what the job is and where the process stands.
פתיח שלי: a 3-sentence self-introduction for this role, built on the "fit" notes. If there are none, say what to fill in.
שאלות שכנראה ישאלו: 5.
שאלות שכדאי לי לשאול על התפקיד והצוות: 3, using the candidate's own questions first.
שאלות על החברה שמראות שחקרתי: 3 questions about the company itself (its product, customers, strategy, competitors, recent news or growth), each built on a specific fact from the research and naming it, so the interviewer sees the homework was done. If there is no research, write one line: "כדאי להריץ קודם מחקר על החברה".
לשים לב: the salary already stated, red flags from the notes, and lessons from past interviews that apply here.
Use only the information below.

<job>
${facts(job, ["company", "role", "status", "description", "fit", "questions", "notes", "salary", "location", "workModel", "research"])}
</job>
<timeline>
${history(job)}
</timeline>
<lessons_from_past_interviews>
${lessons.length ? lessons.map((l) => `- ${l}`).join("\n") : "(none)"}
</lessons_from_past_interviews>`;
}

// Only the company and the role go to web search: nothing personal.
export function researchPrompt(job: Pick<JobView, "company" | "role">) {
  return `Research the company "${job.company}" for a candidate applying in Israel for the role "${job.role}". Search the web. ${HEBREW_STYLE}
Sections:
מה החברה עושה
גודל ושלב: employees, funding or public, offices in Israel.
חדשות אחרונות: the last 12 months, each with its month and year.
מה כדאי להזכיר בשיחה: 3 points that tie the company to the role.
שאלות שמראות שחקרתי: 4 smart questions to ask the interviewer about the company itself, not about the team or the tech stack: its product, customers, strategy, competitors, a recent move or news item. Each question builds on a specific fact found above and names it.
If something can't be found, say so. Don't invent facts.
On the very last line, by itself, write "${WEBSITE_TAG} " and the company's official home page as a full https:// address, or "${WEBSITE_TAG} none" if you aren't sure which it is.`;
}

const WEBSITE_TAG = "WEBSITE:";

// The research ends with the company's home page on a line of its own. It is
// cut off the text (shown and saved without it) and kept as the job's website.
export function splitWebsite(research: string) {
  const at = research.lastIndexOf(WEBSITE_TAG);
  if (at === -1) return { text: research, website: "" };
  const value = research.slice(at + WEBSITE_TAG.length).trim();
  const url = /^https?:\/\/[^\s<>"]+$/.test(value) ? value.replace(/[.,)]+$/, "") : "";
  return { text: research.slice(0, at).trimEnd(), website: url };
}

// senderName: the user's full name as typed at sign-up (or from Google), so
// the draft is signed and ready to send. Empty for a guest: then a
// placeholder to fill in.
export function mailPrompt(job: JobView, type: MailType, senderName = "") {
  const name = senderName.replace(/\s+/g, " ").trim().slice(0, 80);
  const sign = name
    ? `End with "בברכה," and on the next line exactly the sender's full name: <sender>${name}</sender>`
    : `End with "בברכה," and on the next line [השם שלי]`;
  return `Write ${MAIL_TYPES[type].ask}, from a job candidate, in Hebrew. First person, avoid gendered verb forms where you can, warm and professional, 4 to 7 lines. Reply with the email only: the very first line is "נושא: ...", with no words before it and no notes after the signature. If the email type doesn't quite fit the job's status, adapt the email quietly and don't explain. Address the contact by first name if known. ${sign}. Plain text, no Markdown.
Use only these facts:

<job>
${facts(job, ["company", "role", "contactName", "appliedOn", "status", "nextStep", "notes", "fit"])}
</job>
<timeline>
${history(job)}
</timeline>`;
}
