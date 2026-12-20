import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { fillPrompt, MAIL_TYPES, mailPrompt, prepPrompt, researchPrompt, splitWebsite, type MailType } from "@/lib/ai-prompts";
import { loadJob } from "@/lib/data";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import type { Source } from "@/lib/types";

// The Claude buttons. POST /api/ai/fill | prep | research | mail.
//
// fill: returns JSON (the fields found in a pasted job posting).
// prep, research, mail: stream the text as it is written, so the page shows
// it word by word. prep and research are saved on the job when done.
//
// Each call costs money on the ANTHROPIC_API_KEY account, so only signed-in
// users (and sign-up is limited to ALLOWED_EMAILS) can call it.

// Research with web search can take a minute or more.
export const maxDuration = 300;

const MODEL = "claude-opus-5-5";
// If Claude declines (a safety false positive), the API re-runs the request
// on another model by itself.
const FALLBACK = {
  betas: ["server-side-fallback-2026-07-01"] satisfies Anthropic.Beta.AnthropicBeta[] as Anthropic.Beta.AnthropicBeta[],
  fallbacks: "default" as const,
};

const client = new Anthropic();

const FillResult = z.object({
  company: z.string(),
  role: z.string(),
  location: z.string(),
  workModel: z.string(),
  contactName: z.string(),
  phone: z.string(),
  email: z.string(),
  salary: z.string(),
  website: z.string(),
  description: z.string(),
});

const bodySchema = z.object({
  jobId: z.string().max(40).optional(),
  text: z.string().max(30_000).optional(),
  mailType: z.enum(Object.keys(MAIL_TYPES) as [MailType, ...MailType[]]).optional(),
});

export async function POST(request: Request, ctx: RouteContext<"/api/ai/[kind]">) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  const userId = session.user.id;
  const { kind } = await ctx.params;
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return new Response("Bad request", { status: 400 });

  try {
    if (kind === "fill") {
      const text = body.data.text?.trim();
      if (!text) return new Response("Bad request", { status: 400 });
      const message = await client.beta.messages.parse({
        model: MODEL,
        max_tokens: 4000,
        output_config: { effort: "low", format: betaZodOutputFormat(FillResult) },
        messages: [{ role: "user", content: fillPrompt(text) }],
        ...FALLBACK,
      });
      if (!message.parsed_output) return Response.json({ error: "no_result" }, { status: 502 });
      return Response.json(message.parsed_output);
    }

    const job = body.data.jobId ? await loadJob(userId, body.data.jobId) : null;
    if (!job) return new Response("Not found", { status: 404 });

    if (kind === "prep") {
      const lessons = await prisma.job.findMany({
        where: { userId, NOT: [{ id: job.id }, { learned: "" }] },
        select: { learned: true },
        orderBy: { updatedAt: "desc" },
        take: 8,
      });
      return streamText(prepPrompt(job, lessons.map((l) => l.learned)), false, async (text) => {
        await prisma.job.updateMany({ where: { id: job.id, userId }, data: { prep: text } });
      });
    }
    if (kind === "research") {
      return streamText(researchPrompt(job), true, async (answer, sources) => {
        const { text, website } = splitWebsite(answer);
        await prisma.job.updateMany({ where: { id: job.id, userId }, data: { research: text, sources } });
        // The home page found fills the field only if it's still empty.
        if (website) await prisma.job.updateMany({ where: { id: job.id, userId, website: "" }, data: { website } });
      });
    }
    if (kind === "mail") {
      return streamText(mailPrompt(job, body.data.mailType ?? "follow"), false);
    }
    return new Response("Not found", { status: 404 });
  } catch (error) {
    return errorResponse(error);
  }
}

// Streams the answer's text to the browser as plain text. When it's done,
// `onDone` gets the whole text (and the web pages found, for research).
function streamText(
  prompt: string,
  webSearch: boolean,
  onDone?: (text: string, sources: Source[]) => Promise<void>,
) {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const stream = client.beta.messages.stream({
          model: MODEL,
          max_tokens: 16000,
          output_config: { effort: webSearch ? "medium" : "low" },
          tools: webSearch ? [{ type: "web_search_20260209", name: "web_search", max_uses: 5 }] : undefined,
          messages: [{ role: "user", content: prompt }],
          ...FALLBACK,
        });
        let text = "";
        stream.on("text", (delta) => {
          text += delta;
          controller.enqueue(encoder.encode(delta));
        });
        const message = await stream.finalMessage();
        if (message.stop_reason === "refusal") {
          controller.enqueue(encoder.encode("\n\nClaude לא ענה על הבקשה הזו."));
        } else if (onDone && text.trim()) {
          const sources: Source[] = [];
          for (const block of message.content) {
            if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
              for (const r of block.content) {
                if (r.url.startsWith("https://") && !sources.some((s) => s.url === r.url)) {
                  sources.push({ url: r.url, title: r.title });
                }
              }
            }
          }
          await onDone(text, sources.slice(0, 6));
        }
      } catch (error) {
        controller.enqueue(encoder.encode(`\n\n${errorText(error)}`));
      } finally {
        controller.close();
      }
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

function errorText(error: unknown) {
  if (error instanceof Anthropic.RateLimitError) return "יותר מדי בקשות ל-Claude. לנסות שוב בעוד דקה.";
  if (error instanceof Anthropic.AuthenticationError) return "מפתח ה-API של Claude חסר או לא תקין.";
  if (error instanceof Anthropic.APIError) return "Claude לא זמין כרגע. לנסות שוב מאוחר יותר.";
  return "משהו השתבש. לנסות שוב.";
}

function errorResponse(error: unknown) {
  console.error("AI request failed", error);
  return Response.json({ error: errorText(error) }, { status: 502 });
}
