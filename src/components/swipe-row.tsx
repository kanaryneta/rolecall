"use client";

import { useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui";

// A row that a finger can swipe, like in the iPhone's Mail.
// In the 🔔 panel: left, "מחיקה". (Contacts and tasks have SwipeActions, with
// a button that waits.) It counts past SWIPE_AT pixels; the color behind the row says what will happen. Only touch: a
// mouse uses the buttons. Up and down stays the page's scroll
// (touch-action: pan-y), and a swipe never also opens the job.
const SWIPE_AT = 90;

type Props = {
  onDismiss: () => void;
  children: ReactNode;
};

export function SwipeRow({ onDismiss, children }: Props) {
  const [dx, setDx] = useState(0);
  const drag = useRef<{ x: number; y: number; sideways: boolean | null } | null>(null);
  const swiped = useRef(false);

  return (
    <li
      className="todo-row swipe"
      data-dir={dx < 0 ? "drop" : undefined}
      onPointerDown={(e) => {
        if (e.pointerType !== "touch") return;
        drag.current = { x: e.clientX, y: e.clientY, sideways: null };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const mx = e.clientX - d.x;
        const my = e.clientY - d.y;
        // The first 10 pixels decide: sideways is a swipe, up or down is a scroll.
        if (d.sideways === null && Math.hypot(mx, my) > 10) d.sideways = Math.abs(mx) > Math.abs(my);
        if (d.sideways) setDx(Math.min(0, mx));
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        if (!d?.sideways) return setDx(0);
        swiped.current = true;
        if (dx <= -SWIPE_AT) onDismiss();
        setDx(0);
      }}
      onPointerCancel={() => {
        drag.current = null;
        setDx(0);
      }}
      onClickCapture={(e) => {
        if (!swiped.current) return;
        swiped.current = false;
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      <span className="swipe-bg" aria-hidden="true">
        <Icon name="trash" />
        מחיקה
      </span>
      <div className="swipe-in" style={dx ? { translate: `${dx}px 0`, transition: "none" } : undefined}>
        {children}
      </div>
    </li>
  );
}
