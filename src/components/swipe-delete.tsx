"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Modal } from "@/components/ui";
import { OPEN_AT, rowOffset, SHOW_AT, staysOpen } from "@/lib/swipe-delete";

// A row that is deleted like a contact on the iPhone: a finger moves it to the
// right, a red circle with a bin appears on the left and waits. A tap on it
// stretches it over the whole row and asks, in the site's own window; only the
// answer deletes. A tap
// anywhere else, or a swipe back, closes it. Only touch: on a computer the
// delete button is in the edit form. Up and down stays the page's scroll.
//
// phase: rest; open (the circle waits); ask (the question is on the screen);
// gone (deleted, the row closes until the page's new data arrives without it).
type Phase = "rest" | "open" | "ask" | "gone";

type Props = {
  label: string;
  question: string;
  onDelete: () => Promise<void>;
  children: ReactNode;
};

export function SwipeDelete({ label, question, onDelete, children }: Props) {
  const [phase, setPhase] = useState<Phase>("rest");
  // The row's place while a finger holds it.
  const [held, setHeld] = useState<number | null>(null);
  const row = useRef<HTMLLIElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; sideways: boolean | null } | null>(null);
  const swiped = useRef(false);

  // Open: a touch anywhere else on the page closes it.
  useEffect(() => {
    if (phase !== "open") return;
    const close = (e: PointerEvent) => {
      if (!row.current?.contains(e.target as Node)) setPhase("rest");
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [phase]);

  const x = held ?? (phase === "open" ? OPEN_AT : 0);
  const full = held === null && (phase === "ask" || phase === "gone");

  function letGo() {
    drag.current = null;
    if (held === null) return;
    setPhase(staysOpen(held) ? "open" : "rest");
    setHeld(null);
  }

  async function confirm() {
    setPhase("gone");
    try {
      await onDelete();
    } catch {
      setPhase("rest");
    }
  }

  return (
    <li
      ref={row}
      className="sd"
      data-phase={phase}
      data-moved={full || x > 0 || undefined}
      data-held={held !== null || undefined}
      data-shown={full || x >= SHOW_AT || undefined}
      style={{ "--x": full ? "100%" : `${x}px` } as CSSProperties}
      onPointerDown={(e) => {
        swiped.current = false;
        if (e.pointerType !== "touch" || !e.isPrimary || (phase !== "rest" && phase !== "open")) return;
        drag.current = { x: e.clientX, y: e.clientY, sideways: null };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || !e.isPrimary) return;
        const mx = e.clientX - d.x;
        const my = e.clientY - d.y;
        // The first 10 pixels decide: sideways is a swipe, up or down is a scroll.
        if (d.sideways === null && Math.hypot(mx, my) > 10) {
          d.sideways = Math.abs(mx) > Math.abs(my);
          if (d.sideways) {
            swiped.current = true;
            // Counted from here, so the row doesn't jump.
            d.x = e.clientX;
          }
        }
        if (d.sideways) setHeld(rowOffset(e.clientX - d.x, phase === "open"));
      }}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onClickCapture={(e) => {
        // A swipe is not a tap, and a tap on an open row only closes it. (The
        // question's buttons are inside the row too, and must get their taps.)
        const closes = phase === "open" && !button.current?.contains(e.target as Node);
        if (!swiped.current && !closes) return;
        if (!swiped.current) setPhase("rest");
        swiped.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <button
        ref={button}
        type="button"
        className="sd-del"
        aria-label={label}
        // Reachable only while it shows; the edit form has a delete button for everyone.
        tabIndex={phase === "open" ? undefined : -1}
        aria-hidden={phase === "open" ? undefined : true}
        onClick={() => {
          if (phase === "open") setPhase("ask");
        }}
      >
        <TrashFill />
      </button>
      <div className="sd-in">{children}</div>
      {phase === "ask" && (
        <Modal onClose={() => setPhase("rest")} small confirm>
          <div className="in del-confirm">
            <h2>{question}</h2>
            <p className="del-warn" role="alert"><b>המחיקה לא ניתנת לשחזור.</b></p>
            <div className="foot">
              <button type="button" className="btn" onClick={() => setPhase("rest")}>ביטול</button>
              <button type="button" className="btn del-yes" onClick={confirm}>מחיקה</button>
            </div>
          </div>
        </Modal>
      )}
    </li>
  );
}

// A full bin, unlike the outlined one in ui.tsx.
function TrashFill() {
  return (
    <svg viewBox="0 0 17 20" width="17" height="20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M5 2.9V2a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v.9h4.2a.8.8 0 0 1 0 1.6H.8a.8.8 0 0 1 0-1.6zM6.5 2.9h4V2.1a.6.6 0 0 0-.6-.6H7.1a.6.6 0 0 0-.6.6z" />
      <path fillRule="evenodd" d="M1.7 5.5h13.6l-.7 12.2a2.4 2.4 0 0 1-2.4 2.3H4.8a2.4 2.4 0 0 1-2.4-2.3zM5 7.7l.3 9.6h1.2l-.3-9.6zM7.9 7.7v9.6h1.2V7.7zM10.8 7.7l-.3 9.6h1.2l.3-9.6z" />
    </svg>
  );
}
