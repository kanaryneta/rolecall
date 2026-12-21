"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { acceptProposal } from "@/app/actions";
import { turnsForApi, type ChatEvent, type ChatMessage, type ChatPart } from "@/lib/assistant";
import { greetingText, introText, type Greet } from "@/lib/greeting";
import type { JobView } from "@/lib/types";
import { userKey } from "@/lib/user-storage";
import { AssistantFace } from "@/components/assistant-face";
import { StatusPill } from "@/components/ui";

// The personal assistant: a round button with her face at the bottom of every
// page, which opens a chat. Her answers are written as they arrive; under
// Neta's last message "נשלח" turns into "נקרא" when it reaches her, and three
// dots show while she writes. When a pasted email changes where a job stands,
// she suggests a new status and Neta approves it with a button.
//
// The conversation is kept in this browser (localStorage), not in the
// database: on another device it starts over. "שיחה חדשה" clears it. Each
// user has their own: several people can sign in on one browser.

const CHAT_KEY = "assistant-chat-v2";
// Until 21.12.2026 one conversation was shared by everyone on the browser.
// Nobody can tell whose it was, so it is deleted and not given to anyone.
const SHARED_CHAT_KEY = "assistant-chat-v1";
const KEEP = 60;
// The sign-in (session) the bubble last said hello for, on this device.
const GREETED_KEY = "assistant-greeted-session";


const STARTERS = [
  "קיבלתי מייל ממגייסת, אדביק אותו",
  "על מה כדאי לי לעבוד השבוע?",
  "אילו הגשות מחכות לתשובה הכי הרבה זמן?",
];

const newId = () => Math.random().toString(36).slice(2, 10);

export function Assistant({ userId, jobs, firstName, greet }: { userId: string; jobs: JobView[]; firstName: string; greet: Greet }) {
  const storageKey = userKey(CHAT_KEY, userId);
  const [open, setOpen] = useState(false);
  const [intro, setIntro] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [typing, setTyping] = useState(false);
  const [seenId, setSeenId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [restored, setRestored] = useState(false);

  // The conversation from the last visit, after the first render (the server
  // can't know it).
  // Saving waits until the saved one is back in the state, or it would write
  // over it with the empty start.
  useEffect(() => {
    try {
      localStorage.removeItem(SHARED_CHAT_KEY);
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the browser's storage once
      if (Array.isArray(saved)) setMessages(saved);
    } catch {}
    setRestored(true);
  }, [storageKey]);
  useEffect(() => {
    if (!restored) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages.slice(-KEEP)));
    } catch {}
  }, [messages, restored, storageKey]);

  // After every sign-in (a new session), she says hello by the button for a
  // few seconds (src/lib/greeting.ts). Not on every visit.
  useEffect(() => {
    try {
      if (localStorage.getItem(GREETED_KEY) === greet.sessionId) return;
    } catch {
      return;
    }
    // Marked as greeted only once it shows: leaving within the first moment
    // doesn't use it up.
    const show = setTimeout(() => {
      setIntro(true);
      try {
        localStorage.setItem(GREETED_KEY, greet.sessionId);
      } catch {}
    }, 1500);
    const hide = setTimeout(() => setIntro(false), 1500 + 8000);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [greet.sessionId]);

  // Down to the newest message, while she writes too.
  useEffect(() => {
    const log = logRef.current;
    if (log && open) log.scrollTop = log.scrollHeight;
  }, [messages, typing, open]);

  useEffect(() => {
    if (!open) return;
    // With a mouse, straight to typing. On a phone, not: the keyboard would
    // cover half the chat before she read anything.
    if (matchMedia("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // On a phone the chat fills the screen. The keyboard doesn't shrink the
  // page on an iPhone, it covers it: the chat follows the part still visible
  // (visualViewport), so the box she types in stays above the keyboard. The
  // page behind it doesn't scroll meanwhile.
  useEffect(() => {
    const panel = panelRef.current;
    const vv = window.visualViewport;
    if (!open || !panel || !vv || !matchMedia("(max-width: 760px)").matches) return;
    // The screen's full height, to tell when the keyboard is open. Not
    // window.innerHeight: on an iPhone it shrinks with the keyboard too.
    let full = Math.max(document.documentElement.clientHeight, vv.height);
    const fit = () => {
      full = Math.max(full, vv.height);
      panel.style.setProperty("--vv-top", `${vv.offsetTop}px`);
      panel.style.setProperty("--vv-h", `${vv.height}px`);
      // The keyboard is open: no room to leave for the home bar.
      panel.classList.toggle("kb", vv.height < full - 120);
      const log = logRef.current;
      if (log) log.scrollTop = log.scrollHeight;
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    document.documentElement.classList.add("asst-open");
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
      document.documentElement.classList.remove("asst-open");
      panel.classList.remove("kb");
    };
  }, [open]);

  async function send(text: string) {
    text = text.trim();
    if (!text || busy) return;
    const mine: ChatMessage = { id: newId(), role: "user", parts: [{ type: "text", text }] };
    const botId = newId();
    const history = [...messages, mine];
    setMessages(history);
    setDraft("");
    setBusy(true);

    // Adds to her answer (a new message the first time).
    const add = (part: ChatPart) =>
      setMessages((ms) => {
        const last = ms[ms.length - 1];
        if (last?.id !== botId) return [...ms, { id: botId, role: "assistant", parts: [part] }];
        const parts = [...last.parts];
        const tail = parts[parts.length - 1];
        if (part.type === "text" && tail?.type === "text") parts[parts.length - 1] = { ...tail, text: tail.text + part.text };
        else parts.push(part);
        return [...ms.slice(0, -1), { ...last, parts }];
      });

    let answered = false;
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: turnsForApi(history, jobs) }),
      });
      if (!response.ok || !response.body) throw new Error();
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as ChatEvent;
          if (event.t === "seen") {
            setSeenId(mine.id);
            setTyping(true);
          } else if (event.t === "typing") setTyping(true);
          else if (event.t === "text") {
            setTyping(false);
            answered = true;
            add({ type: "text", text: event.v });
          } else if (event.t === "proposal") {
            answered = true;
            const { jobId, status, note, reason } = event;
            add({ type: "proposal", state: "pending", jobId, status, note, reason });
          } else if (event.t === "error") {
            answered = true;
            add({ type: "text", text: event.v });
          }
        }
      }
      if (!answered) add({ type: "text", text: "לא הצלחתי לענות הפעם. אפשר לנסות שוב?" });
    } catch {
      add({ type: "text", text: "אין לי חיבור כרגע. אפשר לנסות שוב בעוד רגע?" });
    } finally {
      setTyping(false);
      setBusy(false);
    }
  }

  function decide(messageId: string, index: number, accept: boolean) {
    const setState = (state: "accepted" | "declined" | "pending") =>
      setMessages((ms) =>
        ms.map((m) =>
          m.id !== messageId ? m : { ...m, parts: m.parts.map((p, i) => (i === index && p.type === "proposal" ? { ...p, state } : p)) },
        ),
      );
    const part = messages.find((m) => m.id === messageId)?.parts[index];
    if (!part || part.type !== "proposal") return;
    if (!accept) return setState("declined");
    setState("accepted");
    startTransition(async () => {
      const result = await acceptProposal(part.jobId, part.status, part.note).catch(() => null);
      if (!result?.ok) setState("pending");
    });
  }

  function restart() {
    if (busy) return;
    setMessages([]);
    setSeenId(null);
    // Like opening the chat: on a phone the keyboard waits for a tap.
    if (matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
  }

  const lastMine = [...messages].reverse().find((m) => m.role === "user");

  return (
    <>
      {intro && !open && (
        <div className="asst-intro" role="status">
          <button
            className="txt"
            onClick={() => {
              setIntro(false);
              setOpen(true);
            }}
          >
            {greetingText(greet.kind, firstName)}
          </button>
          <button className="x" aria-label="סגירה" onClick={() => setIntro(false)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      )}

      <button
        className="asst-fab"
        aria-label={open ? "לסגור את הצ'אט עם העוזרת" : "לשוחח עם העוזרת"}
        aria-expanded={open}
        aria-controls="assistant"
        onClick={() => {
          setIntro(false);
          setOpen(!open);
        }}
      >
        <AssistantFace />
      </button>

      {/* On a phone, a solid cover behind the chat: the iPhone keyboard is
          see-through, and the page behind it would show and jump. */}
      {open && <div className="asst-cover" aria-hidden="true" />}

      <section ref={panelRef} id="assistant" className="asst" role="dialog" aria-label="העוזרת" hidden={!open}>
        {/* Like the Claude app: round floating buttons, her face in the middle. */}
        <header>
          <button className="circ" aria-label="שיחה חדשה" title="שיחה חדשה" onClick={restart} disabled={busy || messages.length === 0}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6" /><path d="M17.5 3.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z" /></svg>
          </button>
          <div className="who">
            <span className="avatar"><AssistantFace /></span>
            <span className="status" aria-live="polite"><b>העוזרת</b> · {typing ? "מקלידה…" : "מחוברת"}</span>
          </div>
          <button className="circ" aria-label="סגירה" onClick={() => setOpen(false)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>

        <div className="log" ref={logRef}>
          <div className="msg bot">{introText(firstName)}</div>
          {messages.length === 0 && (
            <div className="starters">
              {STARTERS.map((s, i) =>
                i === 0 ? (
                  <button key={s} className="btn sm" onClick={() => { setDraft("הנה מייל שקיבלתי:\n\n"); inputRef.current?.focus(); }}>{s}</button>
                ) : (
                  <button key={s} className="btn sm" onClick={() => send(s)}>{s}</button>
                ),
              )}
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className={`turn ${m.role === "user" ? "me" : "bot"}`}>
              {m.parts.map((p, i) =>
                p.type === "text" ? (
                  <div key={i} className={`msg ${m.role === "user" ? "me" : "bot"}`} dir="auto">{p.text}</div>
                ) : (
                  <Suggestion key={i} part={p} job={jobs.find((j) => j.id === p.jobId)} onDecide={(accept) => decide(m.id, i, accept)} />
                ),
              )}
              {m === lastMine && (
                <div className="seen">
                  {seenId === m.id || messages[messages.length - 1] !== m ? (
                    <>נקרא <svg viewBox="0 0 24 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m1 8 4 4 8-9M9 12l2 0 9-9" /></svg></>
                  ) : busy ? (
                    "נשלח"
                  ) : null}
                </div>
              )}
            </div>
          ))}

          {typing && (
            <div className="msg bot dots" role="status" aria-label="העוזרת מקלידה">
              <span /><span /><span />
            </div>
          )}
        </div>

        <form
          className="compose"
          onSubmit={(e) => {
            e.preventDefault();
            send(draft);
          }}
        >
          {/* First, so it's on the right, like in the Claude app. */}
          <button className="send" aria-label="שליחה" disabled={busy || !draft.trim()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
          </button>
          <textarea
            ref={inputRef}
            rows={1}
            value={draft}
            maxLength={15000}
            placeholder="הודעה לעוזרת"
            aria-label="הודעה לעוזרת"
            enterKeyHint="send"
            autoComplete="off"
            dir="auto"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(draft);
              }
            }}
          />
        </form>
      </section>
    </>
  );
}

function Suggestion({
  part,
  job,
  onDecide,
}: {
  part: Extract<ChatPart, { type: "proposal" }>;
  job: JobView | undefined;
  onDecide: (accept: boolean) => void;
}) {
  return (
    <div className="prop">
      <div className="t">
        {job ? <>לעדכן את <b>{job.company}</b> ל־</> : "משרה שכבר לא ברשימה: "}
        <StatusPill status={part.status} />
      </div>
      {part.reason && <div className="r">{part.reason}</div>}
      {part.note && <div className="n">יירשם בציר הזמן: {part.note}</div>}
      {part.state === "pending" && job ? (
        <div className="acts">
          <button className="btn pri sm" onClick={() => onDecide(true)}>לעדכן</button>
          <button className="btn gh sm" onClick={() => onDecide(false)}>לא עכשיו</button>
        </div>
      ) : part.state === "accepted" ? (
        <div className="done">✓ עודכן</div>
      ) : part.state === "declined" ? (
        <div className="done off">לא עודכן</div>
      ) : null}
    </div>
  );
}
