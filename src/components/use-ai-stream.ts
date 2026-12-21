"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { draftOnly } from "@/lib/mail-draft";

// Calls one of the streaming Claude routes (/api/ai/prep | research | mail)
// and shows the text as it arrives. When it's done, prep and research are
// already saved on the job, so the page reloads its data to keep them.

export type AiKind = "prep" | "research" | "mail";

// A mail shows only the email itself, from its subject line on.
const shown = (kind: AiKind, text: string) => (kind === "mail" ? draftOnly(text) : text);

export function useAiStream() {
  const router = useRouter();
  const [state, setState] = useState<{ key: string; text: string; busy: boolean } | null>(null);
  const abort = useRef<AbortController | null>(null);

  const run = useCallback(
    async (kind: AiKind, jobId: string, extra: Record<string, string> = {}) => {
      abort.current?.abort();
      const controller = new AbortController();
      abort.current = controller;
      const key = `${jobId}:${kind}`;
      setState({ key, text: kind === "research" ? "מחפש ברשת…" : "כותב…", busy: true });
      let text = "";
      try {
        const response = await fetch(`/api/ai/${kind}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId, ...extra }),
          signal: controller.signal,
        });
        if (!response.ok || !response.body) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.error ?? "Claude לא זמין כרגע. לנסות שוב מאוחר יותר.");
        }
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          text += decoder.decode(value, { stream: true });
          setState({ key, text: shown(kind, text), busy: true });
        }
        setState({ key, text: shown(kind, text), busy: false });
        if (kind !== "mail") router.refresh();
      } catch (error) {
        if (controller.signal.aborted) return;
        setState({ key, text: error instanceof Error ? error.message : "משהו השתבש", busy: false });
      }
    },
    [router],
  );

  // The streamed text for this job and kind, while it is being written (or
  // for a mail, until another one starts).
  const textFor = (jobId: string, kind: AiKind) => (state?.key === `${jobId}:${kind}` ? state : null);

  // The trash on a mail draft: stop it if it's still being written, and drop it.
  const clear = (jobId: string, kind: AiKind) => {
    if (state?.key !== `${jobId}:${kind}`) return;
    abort.current?.abort();
    setState(null);
  };

  return { run, textFor, clear, setText: (text: string) => setState((s) => (s ? { ...s, text } : s)) };
}
