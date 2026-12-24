import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AI_LIMIT_TEXT } from "@/lib/ai-limit";
import { takeAiCredit } from "@/lib/ai-usage";
import { ASSISTANT_MODEL, client, errorText, FALLBACK } from "@/lib/claude";
import { topicsFormat, topicsPrompt } from "@/lib/practice";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { cleanHint, cleanTopic } from "@/lib/topics";

// A topic and a hint for the interview questions that have no topic (from
// before there were topics, or from a backup). POST /api/practice/topics.

export const maxDuration = 60;

export async function POST() {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  const userId = session.user.id;
  const [questions, topics] = await Promise.all([
    prisma.answer.findMany({ where: { userId, fromInterview: true, topic: "" }, select: { id: true, question: true, answer: true, hint: true }, orderBy: { createdAt: "asc" }, take: 60 }),
    prisma.answer.findMany({ where: { userId, NOT: { topic: "" } }, select: { topic: true }, distinct: ["topic"] }),
  ]);
  if (!questions.length) return Response.json({ ok: true });
  if (!(await takeAiCredit(session.user))) return Response.json({ error: AI_LIMIT_TEXT }, { status: 429 });

  try {
    const message = await client.beta.messages.parse({
      model: ASSISTANT_MODEL,
      max_tokens: 8000,
      output_config: { effort: "low", format: betaZodOutputFormat(topicsFormat) },
      messages: [{ role: "user", content: topicsPrompt(questions, topics.map((t) => t.topic)) }],
      ...FALLBACK,
    });
    const found = (message.parsed_output?.questions ?? []).flatMap((q) => {
      const row = questions[q.number - 1];
      const topic = cleanTopic(q.topic);
      return row && topic ? [{ id: row.id, topic, hint: row.hint || cleanHint(q.hint) }] : [];
    });
    if (!found.length) return Response.json({ error: "הסידור לא הצליח הפעם. לנסות שוב?" }, { status: 502 });
    await prisma.$transaction(found.map(({ id, ...data }) => prisma.answer.updateMany({ where: { id, userId }, data })));
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Sorting questions into topics failed", error);
    return Response.json({ error: errorText(error) }, { status: 502 });
  }
}
