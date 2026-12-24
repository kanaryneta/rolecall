import type Anthropic from "@anthropic-ai/sdk";
import { AI_LIMIT_TEXT } from "@/lib/ai-limit";
import { takeAiCredit } from "@/lib/ai-usage";
import { ASSISTANT_MODEL, client, errorText, FALLBACK } from "@/lib/claude";
import { loadJob } from "@/lib/data";
import { interviewBodySchema, interviewerSystem, QUESTIONS } from "@/lib/interview";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

// The interviewer's next question. POST /api/interview with the interview so
// far (kept in the browser); returns { text }. Not streamed: a question is a
// sentence or two, and it appears at once, like a message in a chat.

export const maxDuration = 60;

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  const userId = session.user.id;
  const body = interviewBodySchema.safeParse(await request.json().catch(() => null));
  // Its turn to ask: nothing yet, or an answer came last; and questions are left.
  if (!body.success || body.data.turns.length % 2 || body.data.turns.length >= QUESTIONS * 2) {
    return new Response("Bad request", { status: 400 });
  }
  const { jobId, kind, lang, turns } = body.data;

  const [job, weak] = await Promise.all([
    jobId ? loadJob(userId, jobId) : null,
    prisma.answer.findMany({
      where: { userId, level: { in: ["HALF", "UNKNOWN"] } },
      select: { question: true },
      orderBy: { updatedAt: "asc" },
      take: 8,
    }),
  ]);
  if (jobId && !job) return new Response("Not found", { status: 404 });
  if (!(await takeAiCredit(session.user))) return Response.json({ error: AI_LIMIT_TEXT }, { status: 429 });

  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: "user", content: "(The candidate has joined. Begin.)" },
    ...turns.map((t) => ({ role: t.role === "me" ? ("user" as const) : ("assistant" as const), content: t.text })),
  ];
  try {
    const message = await client.beta.messages.create({
      model: ASSISTANT_MODEL,
      max_tokens: 4000,
      output_config: { effort: "low" },
      cache_control: { type: "ephemeral" },
      system: interviewerSystem(job, kind, lang, weak.map((w) => w.question)),
      messages,
      ...FALLBACK,
    });
    const text = message.content
      .flatMap((b) => (b.type === "text" ? [b.text] : []))
      .join("")
      .trim();
    if (message.stop_reason === "refusal" || !text) return Response.json({ error: "לא הצלחתי להמשיך את הראיון. לנסות שוב?" }, { status: 502 });
    return Response.json({ text });
  } catch (error) {
    console.error("Interview question failed", error);
    return Response.json({ error: errorText(error) }, { status: 502 });
  }
}
