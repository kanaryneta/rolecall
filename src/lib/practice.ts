import { z } from "zod";
import type { AnswerLevel } from "@/generated/prisma/enums";
import type { AnswerView, InterviewView, JobView } from "@/lib/types";
import { LEVEL_VALUES } from "@/lib/interview";
import { cleanHint, cleanTopic, listTopics, topicRules } from "@/lib/topics";
import { isClosed } from "@/lib/statuses";

// "תרגול שאלות": the questions as cards, one at a time. Pure functions (tested
// in practice.test.ts). The API calls are in src/app/api/practice, the screen
// in src/components/practice.tsx.

export const ROUND = 10;
// How many new questions Claude writes for "הכול מעורבב".
export const NEW_QUESTIONS = 5;

export const markSchema = z.object({ id: z.string().min(1).max(40), level: z.enum(LEVEL_VALUES).nullable() });

// ---------- what to practice ----------

export const weakOnes = (answers: AnswerView[]) => answers.filter((a) => a.level === "HALF" || a.level === "UNKNOWN");

// Written by Claude (or not marked yet) and never practiced.
export const isNew = (a: AnswerView) => a.fromInterview && a.level === null;

export type Topic = { name: string; questions: AnswerView[] };

// The topics of the questions, the fullest first; the ones without a topic last.
export function topicsOf(answers: AnswerView[]): Topic[] {
  const topics = new Map<string, AnswerView[]>();
  for (const a of answers) topics.set(a.topic, [...(topics.get(a.topic) ?? []), a]);
  return [...topics]
    .map(([name, questions]) => ({ name, questions }))
    .sort((a, b) => Number(!a.name) - Number(!b.name) || b.questions.length - a.questions.length || a.name.localeCompare(b.name, "he"));
}

// The questions of one interview that are still in the list. Feedback saved
// before the ids were kept is matched by the question's text.
export function answersOf(interview: InterviewView, answers: AnswerView[]) {
  return interview.feedback.questions.flatMap((q) => {
    const found = answers.find((a) => (q.answerId ? a.id === q.answerId : a.question === q.question));
    return found ? [found] : [];
  });
}

export const unique = (answers: AnswerView[]) => [...new Map(answers.map((a) => [a.id, a])).values()];

// Neighbours from different topics: the first question of every topic, then
// the second of every topic, and so on.
export function spread(answers: AnswerView[]) {
  const seen = new Map<string, number>();
  return answers
    .map((a) => {
      const turn = seen.get(a.topic) ?? 0;
      seen.set(a.topic, turn + 1);
      return { a, turn };
    })
    .sort((x, y) => x.turn - y.turn)
    .map(({ a }) => a);
}

export function shuffle<T>(items: T[], random: () => number = Math.random) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// "הכול מעורבב": new questions, and the rest from everything that has an
// answer to turn the card to. Fewer new ones leave more room for the others.
export function mixed(answers: AnswerView[], random: () => number = Math.random) {
  const fresh = answers.filter(isNew).slice(0, NEW_QUESTIONS);
  const mine = shuffle(answers.filter((a) => !isNew(a) && a.answer), random).slice(0, ROUND - fresh.length);
  return shuffle([...fresh, ...mine], random);
}

export const countOf = (n: number) => (n === 1 ? "שאלה אחת" : `${n} שאלות`);

// ---------- a round ----------

export type Round = { cards: string[]; rest: string[]; at: number; log: { before: AnswerLevel | null; level: AnswerLevel }[] };

export const makeRound = (ids: string[], rest?: string[]): Round => ({ cards: ids.slice(0, ROUND), rest: [...ids.slice(ROUND), ...(rest ?? [])], at: 0, log: [] });

export const marked = (round: Round, before: AnswerLevel | null, level: AnswerLevel): Round => ({ ...round, at: round.at + 1, log: [...round.log, { before, level }] });

export const undone = (round: Round): Round => (round.at === 0 ? round : { ...round, at: round.at - 1, log: round.log.slice(0, -1) });

// The cards of a finished round to go over again.
export const missed = (round: Round) => round.cards.filter((_, i) => round.log[i]?.level !== "KNOWN");

// ---------- Claude: new questions, and topics for the ones without ----------

export const newQuestionsFormat = z.object({
  questions: z.array(z.object({ question: z.string(), topic: z.string(), hint: z.string(), answer: z.string() })),
});

type Known = Pick<AnswerView, "question" | "topic" | "level">;

export function newQuestionsPrompt(jobs: Pick<JobView, "role" | "status">[], known: Known[]) {
  const roles = [...new Set(jobs.filter((j) => !isClosed(j.status)).map((j) => j.role.trim()).filter(Boolean))].slice(0, 8);
  const weak = [...new Set(known.filter((k) => k.topic && (k.level === "HALF" || k.level === "UNKNOWN")).map((k) => k.topic))];
  return `Write ${NEW_QUESTIONS} new questions for someone preparing for professional job interviews in Israel. They practice with cards: the question, a hint, and the answer on the back.

- Only questions of professional knowledge, with an answer that is right or wrong. Nothing about the person or their experience.
- What a real interviewer for these roles asks often, answered aloud in under a minute, without writing code.
- Prefer the topics that went badly, each question on something different, and add one topic that isn't there yet.
- Not one of <known_questions>, also not in other words.
- question: up to 200 characters, in Hebrew with technical terms in English. No gender.
- ${topicRules}
- answer: the correct answer in Hebrew, 2 to 4 short sentences to say in an interview, plain text with no Markdown, technical terms in English. Only what you are sure of.

<roles>
${roles.join("\n") || "(not given: junior software developer)"}
</roles>
<topics_that_went_badly>
${weak.join("\n") || "(none yet)"}
</topics_that_went_badly>
${listTopics(known.map((k) => k.topic))}
<known_questions>
${known.map((k) => `- ${k.question}`).join("\n") || "(none)"}
</known_questions>`;
}

// What Claude wrote, as rows to save; without empty ones and repeats.
export function readNewQuestions(raw: z.infer<typeof newQuestionsFormat>, known: string[]) {
  const have = new Set(known.map((q) => q.trim()));
  return raw.questions.flatMap((q) => {
    const question = q.question.trim().slice(0, 300);
    const answer = q.answer.trim();
    if (!question || !answer || have.has(question)) return [];
    have.add(question);
    return [{ question, answer, topic: cleanTopic(q.topic), hint: cleanHint(q.hint), fromInterview: true as const }];
  }).slice(0, NEW_QUESTIONS);
}

export const topicsFormat = z.object({
  questions: z.array(z.object({ number: z.number().int(), topic: z.string(), hint: z.string() })),
});

export function topicsPrompt(questions: Pick<AnswerView, "question" | "answer">[], topics: string[]) {
  return `Below are interview questions someone practices with cards. For every question, by its number, write:
- ${topicRules}

Give questions that belong together the same topic.

${listTopics(topics)}
<questions>
${questions.map((q, i) => `${i + 1}. ${q.question}${q.answer ? `\n   Answer: ${q.answer.slice(0, 600)}` : ""}`).join("\n")}
</questions>`;
}
