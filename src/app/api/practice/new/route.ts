import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AI_LIMIT_TEXT } from "@/lib/ai-limit";
import { takeAiCredit } from "@/lib/ai-usage";
import { client, errorText, FALLBACK, MODEL } from "@/lib/claude";
import { newQuestionsFormat, newQuestionsPrompt, readNewQuestions } from "@/lib/practice";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import type { AnswerView } from "@/lib/types";

// New questions for "הכול מעורבב". POST /api/practice/new; returns { answers },
// after saving them. Only the names of the roles and the questions are sent.

export const maxDuration = 120;

export async function POST() {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  const userId = session.user.id;
  const [jobs, known] = await Promise.all([
    prisma.job.findMany({ where: { userId }, select: { role: true, status: true }, orderBy: { updatedAt: "desc" }, take: 40 }),
    prisma.answer.findMany({ where: { userId }, select: { question: true, topic: true, level: true }, orderBy: { updatedAt: "desc" }, take: 200 }),
  ]);
  if (!(await takeAiCredit(session.user))) return Response.json({ error: AI_LIMIT_TEXT }, { status: 429 });

  try {
    const message = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 8000,
      output_config: { effort: "low", format: betaZodOutputFormat(newQuestionsFormat) },
      messages: [{ role: "user", content: newQuestionsPrompt(jobs, known) }],
      ...FALLBACK,
    });
    const rows = message.parsed_output ? readNewQuestions(message.parsed_output, known.map((k) => k.question)) : [];
    if (!rows.length) return Response.json({ error: "לא נכתבו שאלות חדשות הפעם. לנסות שוב?" }, { status: 502 });
    const answers: AnswerView[] = rows.map((row) => ({ ...row, id: crypto.randomUUID(), starred: false, hidden: false, level: null }));
    await prisma.answer.createMany({ data: answers.map((a) => ({ ...a, userId })) });
    return Response.json({ answers });
  } catch (error) {
    console.error("New practice questions failed", error);
    return Response.json({ error: errorText(error) }, { status: 502 });
  }
}
