"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useChatFit } from "@/components/use-chat-fit";

// The one chat window of the site: the assistant and the practice interview
// are both drawn by it, so they look and move the same (header, bubbles, the
// box to type in, the iPhone keyboard). What each says is in assistant.tsx
// and interview.tsx.

export function ChatPanel({ open, id, label, className = "", avatar, status, start, onClose, watch, above, compose, children }: {
  open: boolean;
  id: string;
  label: string;
  className?: string;
  avatar: ReactNode;
  status: ReactNode;
  start?: ReactNode; // a round button at the header's start, across from the X
  onClose: () => void;
  watch: unknown; // when it changes, the log scrolls: down to the newest message, or to the top of a page with nothing to answer
  above?: ReactNode; // over the box to type in
  compose: { placeholder: string; value: string; max: number; disabled: boolean; onChange: (text: string) => void; onSend: () => void } | null;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const chatting = compose !== null;
  useChatFit(open, panelRef, logRef, chatting);

  useEffect(() => {
    const log = logRef.current;
    if (log && open) log.scrollTop = chatting ? log.scrollHeight : 0;
  }, [watch, open, chatting]);

  return (
    <>
      {/* On a phone, a solid cover behind the chat: the iPhone keyboard is
          see-through, and the page behind it would show and jump. */}
      {open && <div className="asst-cover" aria-hidden="true" />}

      <section ref={panelRef} id={id} className={`asst ${className}`} role="dialog" aria-label={label} hidden={!open}>
        {/* Like the Claude app: round floating buttons, the face in the middle. */}
        <header>
          {start ?? <span />}
          <div className="who">
            <span className="avatar">{avatar}</span>
            <span className="status" aria-live="polite">{status}</span>
          </div>
          <button className="circ" aria-label="סגירה" onClick={onClose}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>

        <div className="log" ref={logRef}>{children}</div>

        {above}
        {compose && (
          <form
            className="compose"
            onSubmit={(e) => {
              e.preventDefault();
              compose.onSend();
            }}
          >
            {/* First, so it's on the right, like in the Claude app. */}
            <button className="send" aria-label="שליחה" disabled={compose.disabled || !compose.value.trim()}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
            </button>
            <textarea
              rows={1}
              value={compose.value}
              maxLength={compose.max}
              placeholder={compose.placeholder}
              aria-label={compose.placeholder}
              enterKeyHint="send"
              autoComplete="off"
              dir="auto"
              onChange={(e) => compose.onChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  compose.onSend();
                }
              }}
            />
          </form>
        )}
      </section>
    </>
  );
}

// Like a person: a message is read first, and a moment later the dots show.
export const READ_TO_TYPING = 700;

// Under the user's last message: "נשלח", and "נקרא" once it arrived.
export function Seen({ read, sent }: { read: boolean; sent: boolean }) {
  return (
    <div className="seen">
      {read ? (
        <>נקרא <svg viewBox="0 0 24 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m1 8 4 4 8-9M9 12l2 0 9-9" /></svg></>
      ) : sent ? (
        "נשלח"
      ) : null}
    </div>
  );
}

export function Typing({ label }: { label: string }) {
  return (
    <div className="msg bot dots" role="status" aria-label={label}>
      <span /><span /><span />
    </div>
  );
}
