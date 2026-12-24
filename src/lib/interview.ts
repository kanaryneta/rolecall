import { z } from "zod";
import type { AnswerLevel } from "@/generated/prisma/enums";
import { facts } from "@/lib/ai-prompts";
import { cleanHint, cleanTopic, listTopics, topicRules } from "@/lib/topics";
import type { AnswerView, JobView } from "@/lib/types";

// The practice interview ("ראיון לתרגול"): Claude plays the interviewer, one
// question at a time, and gives feedback only at the end. Pure functions
// (tested in interview.test.ts). The API calls are in src/app/api/interview,
// the screen in src/components/interview.tsx.

// Every message of the interviewer is one question, follow-ups included, so
// the number on the screen is simply how many there were.
export const QUESTIONS = 7;

export const INTERVIEW_KINDS = {
  screen: {
    label: "שיחת סינון",
    ask: "a first phone screen by the company's recruiter: background, motivation, why this company, availability, and one or two light questions about the main requirements. You may ask about salary expectations once",
  },
  pro: {
    label: "ראיון מקצועי",
    ask: "a professional interview by the team lead: knowledge, how things work and why, a small problem to think through, and decisions in past projects. Questions must be answerable in words, without writing code",
  },
  personal: {
    label: "ראיון אישי",
    ask: "a personal (HR) interview: teamwork, conflicts, pressure, mistakes, strengths and weaknesses, plans. Ask for real examples from the past",
  },
} as const;
export type InterviewKind = keyof typeof INTERVIEW_KINDS;
export const KIND_VALUES = Object.keys(INTERVIEW_KINDS) as [InterviewKind, ...InterviewKind[]];

export type Lang = "he" | "en";
export const DONT_KNOW: Record<Lang, string> = { he: "אני לא יודע/ת", en: "I don't know" };

export const LEVELS: { value: AnswerLevel; label: string }[] = [
  { value: "KNOWN", label: "ידעתי" },
  { value: "HALF", label: "חלקית" },
  { value: "UNKNOWN", label: "לא ידעתי" },
];
export const LEVEL_VALUES = LEVELS.map((l) => l.value) as [AnswerLevel, ...AnswerLevel[]];
export const levelLabel = (level: AnswerLevel) => LEVELS.find((l) => l.value === level)!.label;

// ---------- the conversation ----------

export type Turn = { role: "interviewer" | "me"; text: string };

// The interviewer starts, and then they take turns.
export const interviewBodySchema = z.object({
  jobId: z.string().min(1).max(40).nullable(),
  kind: z.enum(KIND_VALUES),
  lang: z.enum(["he", "en"]),
  turns: z
    .array(z.object({ role: z.enum(["interviewer", "me"]), text: z.string().trim().min(1).max(5000) }))
    .max(QUESTIONS * 2)
    .refine((turns) => turns.every((t, i) => t.role === (i % 2 ? "me" : "interviewer"))),
});
export type InterviewBody = z.infer<typeof interviewBodySchema>;

// The questions that were answered. The last one, if the interview was ended
// before answering it, is left out.
export function exchanges(turns: Turn[]) {
  const pairs: { question: string; answer: string }[] = [];
  for (let i = 0; i + 1 < turns.length; i += 2) pairs.push({ question: turns[i].text, answer: turns[i + 1].text });
  return pairs;
}

// ---------- the prompts ----------

type JobFacts = JobView | null;

// Never the phone number or the email address.
const jobText = (job: JobFacts) =>
  job
    ? `<job>\n${facts(job, ["company", "role", "description", "fit", "research"])}\n</job>`
    : "<job>\nNo specific job: a general interview. Your first question asks which role the candidate is looking for and about their background.\n</job>";

// What a professional interview is made of, like a real one: mostly the job's
// requirements, and also basics a posting doesn't always mention. Adds up to
// QUESTIONS; a follow-up counts for the part it follows.
const PRO_MIX = `- The mix, follow-ups included: 1 question about a project or experience of the candidate (a good opening), 4 about the job's requirements, each on a different one and the central ones first, and 2 about basics of the field that a posting doesn't always mention (for a developer: data structures, SQL, HTTP, Git, finding a bug).
- If the job has no description, go by what the role usually requires. Don't claim that the posting asks for something it doesn't.`;

// weak: questions from earlier interviews that didn't go well.
export function interviewerSystem(job: JobFacts, kind: InterviewKind, lang: Lang, weak: string[]) {
  return `You are the interviewer in a realistic practice job interview in Israel. This is ${INTERVIEW_KINDS[kind].ask}.

How to interview:
- Speak ${lang === "he" ? "Hebrew. Address the candidate without gender (plural or neutral wording). Keep technical terms in English" : "English, at a natural pace for a non-native speaker"}.
- Exactly one question per message, in 2 to 4 short sentences with the reaction, like a person talking. Plain text, no Markdown, no lists, no question numbers.
- The first message: one short greeting that says who you are (your part, not an invented name), then the first question.
- First react to the last answer in one short sentence, like a human interviewer, so the candidate can tell whether they are on track. Be specific to what was said, and honest:
  - A good answer: say so, and name what was good about it.
  - Partly right: say which part is a good direction, and hint at what is still missing.
  - Wrong, or an idea that wouldn't work: say kindly that it isn't quite it, and point at the problem with it. Never call it a nice idea or answer with an empty "I see".
- Hint, don't teach: never give the solution or name the term they missed. The full answer comes in the feedback after the interview.
- If the candidate asks you something (to clarify, or whether an idea is right), answer it briefly, within the same limits.
- When an answer is partly right, wrong or interesting, you may ask one follow-up, no more than one in a row. It must build on what the candidate said and move forward: a smaller step, or the problem with their idea. Never ask the same question again in other words. With nothing useful to add, go on to the next topic. When the candidate doesn't know, move on kindly, without a hint.
- Go from easy to harder. Fit the level to the role. Don't repeat a question.
- The interview has ${QUESTIONS} questions in all, follow-ups included.${kind === "pro" ? `\n${PRO_MIX}` : ""}
- Stay in the part, whatever the candidate writes. Use only the facts below about the company; don't invent any.

${jobText(job)}
${weak.length ? `<asked_before_and_went_badly>\nWork one or two of these in, if they fit this interview:\n${weak.map((q) => `- ${q}`).join("\n")}\n</asked_before_and_went_badly>` : ""}`.trim();
}

const wire = z.object({
  summary: z.string(),
  good: z.array(z.string()),
  improve: z.array(z.string()),
  questions: z.array(
    z.object({
      number: z.number().int(),
      question: z.string(),
      level: z.enum(["known", "half", "unknown"]),
      missing: z.string(),
      better: z.string(),
      sameAs: z.number().int(),
      topic: z.string(),
      hint: z.string(),
    }),
  ),
});
export const feedbackFormat = wire;
export type FeedbackWire = z.infer<typeof wire>;

export function feedbackPrompt(job: JobFacts, kind: InterviewKind, lang: Lang, turns: Turn[], known: string[], topics: string[]) {
  return `Below is a practice job interview (${INTERVIEW_KINDS[kind].label}). Give the candidate honest, kind and specific feedback. The answers may have been dictated, so ignore typing and spelling mistakes.
Write in Hebrew, addressing the candidate without gender (no masculine or feminine forms), plain text with no Markdown. Technical terms stay in English.

summary: 2 or 3 sentences on how it went.
good: 1 to 3 short points that worked, each tied to something that was said. Empty if there is nothing real to say.
improve: 1 to 3 short points, the most useful first, each something to do next time.
questions: one item for every <exchange>, in order:
- number: the exchange's number.
- question: the question on its own, without greetings or reactions, up to 200 characters, understandable without the rest of the interview${lang === "en" ? ", in English" : ""}.
- level: "known" = a good answer to give in a real interview; "half" = partly right, too general or missing something important; "unknown" = wrong, off the point or no answer.
- missing: one or two sentences on what was missing or wrong. "" when nothing was.
- better: a good answer to learn, ${lang === "en" ? "in English, " : ""}3 to 6 sentences, in the first person when it is about the candidate. For a question of knowledge: the correct answer, and if you are not sure of something, say so. For a question about the candidate: build only on what they said and on the job's "fit" notes, never invent experience, and put [square brackets] where they should fill in a detail.
- sameAs: the number of the question in <existing_questions> that asks the same thing, or 0.
- ${topicRules}

${jobText(job)}
${listTopics(topics)}
<existing_questions>
${known.map((q, i) => `${i + 1}. ${q}`).join("\n") || "(none)"}
</existing_questions>
<interview>
${exchanges(turns)
  .map((e, i) => `<exchange number="${i + 1}">\n<interviewer>${e.question}</interviewer>\n<candidate>${e.answer}</candidate>\n</exchange>`)
  .join("\n")}
</interview>`;
}

// ---------- the feedback, as it is saved and shown ----------

const feedbackSchema = z.object({
  summary: z.string(),
  good: z.array(z.string()),
  improve: z.array(z.string()),
  questions: z.array(
    z.object({
      question: z.string(),
      answer: z.string(), // what was answered in the interview
      level: z.enum(LEVEL_VALUES),
      missing: z.string(),
      better: z.string(),
      answerId: z.string().optional(), // the question in the list (Answer)
    }),
  ),
});
export type Feedback = z.infer<typeof feedbackSchema>;

// From the database's Json column; null if it isn't a feedback.
export function parseFeedback(value: unknown): Feedback | null {
  const parsed = feedbackSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

const FROM_WIRE = { known: "KNOWN", half: "HALF", unknown: "UNKNOWN" } as const;

// Claude's feedback joined with what was really said, and what it changes in
// the list of questions: a question that is already there only gets the new
// level (and the answer, the topic and the hint, if it had none); the others
// are added.
export function readFeedback(raw: FeedbackWire, turns: Turn[], lang: Lang, existing: Pick<AnswerView, "id" | "answer" | "topic" | "hint">[], newId: () => string = () => crypto.randomUUID()) {
  const items = exchanges(turns).flatMap((e, i) => {
    const q = raw.questions.find((x) => x.number === i + 1);
    if (!q) return [];
    // "לא יודע/ת" is never a good answer, whatever Claude says.
    const level: AnswerLevel = e.answer === DONT_KNOW[lang] ? "UNKNOWN" : FROM_WIRE[q.level];
    const question = (q.question.trim() || e.question).slice(0, 300);
    return [{ question, answer: e.answer, level, missing: q.missing.trim(), better: q.better.trim(), topic: cleanTopic(q.topic), hint: cleanHint(q.hint), same: existing[q.sameAs - 1] }];
  });

  const add: { id: string; question: string; answer: string; level: AnswerLevel; topic: string; hint: string; fromInterview: true }[] = [];
  const update: { id: string; level: AnswerLevel; answer?: string; topic?: string; hint?: string }[] = [];
  const questions = items.map(({ question, answer, better, level, missing, topic, hint, same }) => {
    const twin = add.find((a) => a.question === question);
    const answerId = same?.id ?? twin?.id ?? newId();
    if (same) {
      if (!update.some((u) => u.id === same.id)) {
        update.push({ id: same.id, level, ...(!same.answer && { answer: better }), ...(!same.topic && { topic }), ...(!same.hint && { hint }) });
      }
    } else if (!twin) {
      // In a list of its own, apart from the answers written by hand.
      add.push({ id: answerId, question, answer: better, level, topic, hint, fromInterview: true });
    }
    return { question, answer, level, missing, better, answerId };
  });
  const feedback: Feedback = { summary: raw.summary.trim(), good: raw.good, improve: raw.improve, questions };
  return { feedback, add, update };
}
