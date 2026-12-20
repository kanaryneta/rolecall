import Anthropic from "@anthropic-ai/sdk";

// What every call to Claude shares: the client (the key stays on the server,
// in ANTHROPIC_API_KEY), the model, and the Hebrew error messages.
// Used by src/app/api/ai/[kind]/route.ts and src/app/api/assistant/route.ts.

export const MODEL = "claude-opus-5-5";
// The assistant's chat: half the price of Opus, and good enough for a chat
// (Neta's choice, 20.12.2026). The buttons on a job stay on MODEL.
export const ASSISTANT_MODEL = "claude-sonnet-5-5";

// If Claude declines (a safety false positive), the API re-runs the request
// on another model by itself.
export const FALLBACK = {
  betas: ["server-side-fallback-2026-07-01"] satisfies Anthropic.Beta.AnthropicBeta[] as Anthropic.Beta.AnthropicBeta[],
  fallbacks: "default" as const,
};

export const client = new Anthropic();

export function errorText(error: unknown) {
  if (error instanceof Anthropic.RateLimitError) return "יותר מדי בקשות ל-Claude. לנסות שוב בעוד דקה.";
  if (error instanceof Anthropic.AuthenticationError) return "מפתח ה-API של Claude חסר או לא תקין.";
  if (error instanceof Anthropic.APIError) return "Claude לא זמין כרגע. לנסות שוב מאוחר יותר.";
  return "משהו השתבש. לנסות שוב.";
}
