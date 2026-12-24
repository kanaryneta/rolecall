import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AI_LIMIT_TEXT } from "@/lib/ai-limit";
import { takeAiCredit } from "@/lib/ai-usage";
import { client, errorText, FALLBACK, MODEL } from "@/lib/claude";
import { loadJob } from "@/lib/data";
import { exchanges, feedbackFormat, feedbackPrompt, interviewBodySchema, readFeedback } from "@/lib/interview";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

// The end of a practice interview. POST /api/interview/feedback with the whole
// conversation; returns { feedback }, after saving it and adding its questions
// to the list on the "הכנה לראיון" page.

export const maxDuration = 300;

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  const userId = session.user.id;
  const body = interviewBodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success || exchanges(body.data.turns).length === 0) return new Response("Bad request", { status: 400 });
  const { jobId, kind, lang, turns } = body.data;

  const [job, existing] = await Promise.all([
    jobId ? loadJob(userId, jobId) : null,
    prisma.answer.findMany({ where: { userId }, select: { id: true, question: true, answer: true, topic: true, hint: true }, orderBy: { updatedAt: "desc" }, take: 200 }),
  ]);
  if (jobId && !job) return new Response("Not found", { status: 404 });
  if (!(await takeAiCredit(session.user))) return Response.json({ error: AI_LIMIT_TEXT }, { status: 429 });

  try {
    const message = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "medium", format: betaZodOutputFormat(feedbackFormat) },
      messages: [{ role: "user", content: feedbackPrompt(job, kind, lang, turns, existing.map((a) => a.question), existing.map((a) => a.topic)) }],
      ...FALLBACK,
    });
    const { feedback, add, update } = message.parsed_output
      ? readFeedback(message.parsed_output, turns, lang, existing)
      : { feedback: null, add: [], update: [] };
    if (!feedback?.questions.length) return Response.json({ error: "המשוב לא נכתב הפעם. לנסות שוב?" }, { status: 502 });

    // All of it or none, so trying again never leaves a question twice.
    await prisma.$transaction([
      prisma.interview.create({ data: { userId, jobId: job?.id, kind, company: job?.company ?? "", role: job?.role ?? "", feedback } }),
      prisma.answer.createMany({ data: add.map((a) => ({ ...a, userId })) }),
      ...update.map(({ id, ...data }) => prisma.answer.updateMany({ where: { id, userId }, data })),
    ]);
    return Response.json({ feedback });
  } catch (error) {
    console.error("Interview feedback failed", error);
    return Response.json({ error: errorText(error) }, { status: 502 });
  }
}
