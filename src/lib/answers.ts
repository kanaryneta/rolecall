import type { AnswerView } from "@/lib/types";

// The ready answers in the order they are shown: starred first, then the rest
// in the order they were written. Split into the ones shown under an open job
// and the hidden ones.
export function orderAnswers(answers: AnswerView[]) {
  const ordered = [...answers.filter((a) => a.starred), ...answers.filter((a) => !a.starred)];
  return { shown: ordered.filter((a) => !a.hidden), hidden: ordered.filter((a) => a.hidden) };
}

// The answers written by hand, and the questions practice interviews added:
// two lists on the "הכנה לראיון" page. Only the first is under an open job.
export function splitAnswers(answers: AnswerView[]) {
  return { ready: answers.filter((a) => !a.fromInterview), practice: answers.filter((a) => a.fromInterview) };
}
