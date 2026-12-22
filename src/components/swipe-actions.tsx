"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Icon, Modal } from "@/components/ui";
import { OPEN_AT, rowOffset, SHOW_AT, sideAfter, type Side } from "@/lib/swipe-actions";

// A row with buttons under it, like a contact on the iPhone: a finger moves it
// to the right and a red circle with a bin appears on the left, or (onDone)
// to the left and a green circle with ✓ appears on the right. The circle waits
// for a tap, which stretches it over the whole row. With a question the site's
// own window asks first; without one it happens at once (the message at the
// bottom has "ביטול"). A tap anywhere else, or a swipe back, closes the row.
// Only touch: on a computer there are other buttons. Up and down stays the
// page's scroll.
//
// phase: rest; open (the circle waits); ask (the question is on the screen);
// gone (it happened: the row closes until the new data arrives without it).
type Phase = "rest" | "open" | "ask" | "gone";

// The row closes before the server is asked, or a fast answer would cut the
// movement in the middle.
const CLOSING = 350;
// Still here so long after the answer: the row has something new to show.
const STILL_HERE = 1500;

type Props = {
  className?: string;
  deleteLabel: string;
  question?: string;
  // A rejected promise brings the row back.
  onDelete: () => Promise<void>;
  doneLabel?: string;
  onDone?: () => Promise<void>;
  children: ReactNode;
};

export function SwipeActions({ className = "", deleteLabel, question, onDelete, doneLabel, onDone, children }: Props) {
  const [phase, setPhase] = useState<Phase>("rest");
  // The button that is open, or was last.
  const [side, setSide] = useState<Side>("delete");
  // The row's place while a finger holds it.
  const [held, setHeld] = useState<number | null>(null);
  const row = useRef<HTMLLIElement>(null);
  const buttons = useRef<Partial<Record<Side, HTMLButtonElement | null>>>({});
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

  const sign = side === "delete" ? 1 : -1;
  const x = held ?? (phase === "open" ? OPEN_AT * sign : 0);
  const full = held === null && (phase === "ask" || phase === "gone");
  // The side the row has moved to now.
  const now: Side = full || !x ? side : x > 0 ? "delete" : "done";

  function letGo() {
    drag.current = null;
    if (held === null) return;
    const opened = sideAfter(held);
    if (opened) setSide(opened);
    else if (held) setSide(now);
    setPhase(opened ? "open" : "rest");
    setHeld(null);
  }

  async function run(action: () => Promise<void>) {
    setPhase("gone");
    try {
      await new Promise((resolve) => setTimeout(resolve, CLOSING));
      await action();
      setTimeout(() => setPhase("rest"), STILL_HERE);
    } catch {
      setPhase("rest");
    }
  }

  function tapped(which: Side) {
    if (phase !== "open" || side !== which) return;
    if (which === "delete") {
      if (question) setPhase("ask");
      else void run(onDelete);
      return;
    }
    if (onDone) void run(onDone);
  }

  const button = (which: Side, label: string, icon: ReactNode) => {
    const open = phase === "open" && side === which;
    return (
      <button
        ref={(el) => { buttons.current[which] = el; }}
        type="button"
        className={`sd-b ${which}`}
        aria-label={label}
        // Reachable only while it shows; everyone else has the other buttons.
        tabIndex={open ? undefined : -1}
        aria-hidden={open ? undefined : true}
        onClick={() => tapped(which)}
      >
        {icon}
      </button>
    );
  };

  return (
    <li
      ref={row}
      className={`sd ${className}`}
      data-phase={phase}
      data-moved={full || x ? now : undefined}
      data-held={held !== null || undefined}
      data-shown={full || Math.abs(x) >= SHOW_AT ? now : undefined}
      style={{ "--x": full ? `${100 * sign}%` : `${x}px`, "--w": full ? "100%" : `${Math.abs(x)}px` } as CSSProperties}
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
        if (d.sideways) setHeld(rowOffset(e.clientX - d.x, phase === "open" ? side : null, !!onDone));
      }}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onClickCapture={(e) => {
        // A swipe is not a tap, and a tap on an open row only closes it. (The
        // question's buttons are inside the row too, and must get their taps.)
        const closes = phase === "open" && !buttons.current[side]?.contains(e.target as Node);
        if (!swiped.current && !closes) return;
        if (!swiped.current) setPhase("rest");
        swiped.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {button("delete", deleteLabel, <TrashFill />)}
      {onDone && button("done", doneLabel ?? "בוצע", <Icon name="check" />)}
      <div className="sd-in">{children}</div>
      {phase === "ask" && (
        <Modal onClose={() => setPhase("rest")} small confirm>
          <div className="in del-confirm">
            <h2>{question}</h2>
            <p className="del-warn" role="alert"><b>המחיקה לא ניתנת לשחזור.</b></p>
            <div className="foot">
              <button type="button" className="btn" onClick={() => setPhase("rest")}>ביטול</button>
              <button type="button" className="btn del-yes" onClick={() => void run(onDelete)}>מחיקה</button>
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
