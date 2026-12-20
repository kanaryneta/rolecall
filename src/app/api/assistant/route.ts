import type Anthropic from "@anthropic-ai/sdk";
import { assistantSystem, chatBodySchema, parseProposal, PROPOSE_TOOL, type ChatEvent } from "@/lib/assistant";
import { ASSISTANT_MODEL, client, errorText, FALLBACK } from "@/lib/claude";
import { loadTrackerData } from "@/lib/data";
import { todayInIsrael } from "@/lib/dates";
import { getSession } from "@/lib/session";

// The assistant's chat. POST /api/assistant with the conversation so far
// ({ messages: [{ role, text }] }, kept in the browser). Streams back one JSON
// object per line (ChatEvent in src/lib/assistant.ts): "seen" as soon as the
// message arrives, then the answer's text as it is written, and a
// "proposal" when she suggests changing a job's status. Nothing is changed
// here: Neta approves a suggestion with a button (acceptProposal in
// src/app/actions.ts).

export const maxDuration = 120;

// A suggestion, then a few more words: at most a few rounds per message.
const MAX_ROUNDS = 4;

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  const body = chatBodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return new Response("Bad request", { status: 400 });

  const data = await loadTrackerData(session.user.id);
  const jobIds = data.jobs.map((j) => j.id);
  const system = assistantSystem(data, todayInIsrael());
  const messages: Anthropic.Beta.BetaMessageParam[] = body.data.messages.map((m) => ({ role: m.role, content: m.text }));

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ChatEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      send({ t: "seen" });
      try {
        for (let round = 0; round < MAX_ROUNDS; round++) {
          if (round > 0) send({ t: "typing" });
          const response = client.beta.messages.stream({
            model: ASSISTANT_MODEL,
            max_tokens: 16000,
            output_config: { effort: "medium" },
            // The jobs are the long part and stay the same between messages.
            cache_control: { type: "ephemeral" },
            system,
            tools: [PROPOSE_TOOL],
            messages,
            ...FALLBACK,
          });
          response.on("text", (delta) => send({ t: "text", v: delta }));
          const message = await response.finalMessage();
          if (message.stop_reason === "refusal") {
            send({ t: "text", v: "\n\nעל זה לא אוכל לענות." });
            break;
          }
          if (message.stop_reason !== "tool_use") break;

          // Each suggestion goes to the browser as a button. Claude hears
          // that it was shown, not that anything changed.
          const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
          for (const block of message.content) {
            if (block.type !== "tool_use") continue;
            const proposal = block.name === PROPOSE_TOOL.name ? parseProposal(block.input, jobIds) : null;
            if (proposal) send({ t: "proposal", ...proposal });
            results.push({
              type: "tool_result",
              tool_use_id: block.id,
              content: proposal
                ? "Shown to Neta as a suggestion with an approve button. She hasn't decided yet."
                : "Invalid: use a job id from <job id=...> and one of the statuses.",
              is_error: !proposal,
            });
          }
          messages.push({ role: "assistant", content: message.content }, { role: "user", content: results });
        }
      } catch (error) {
        console.error("Assistant request failed", error);
        send({ t: "error", v: errorText(error) });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
