import type { AnswerView } from "@/lib/types";

// The ready answers in the order they are shown: starred first, then the rest
// in the order they were written. Split into the ones shown on the jobs page
// and the hidden ones.
export function orderAnswers(answers: AnswerView[]) {
  const ordered = [...answers.filter((a) => a.starred), ...answers.filter((a) => !a.starred)];
  return { shown: ordered.filter((a) => !a.hidden), hidden: ordered.filter((a) => a.hidden) };
}
