"use client";

import { useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import { completeTask, dismissTask, setWeeklyGoal, undoTask } from "@/app/actions";
import { attentionItems, type AttentionItem } from "@/lib/attention";
import type { Day } from "@/lib/dates";
import { summary, weeklyProgress } from "@/lib/stats";
import type { TrackerData } from "@/lib/types";
import { Icon } from "@/components/ui";

// The boxes of the "השבוע" page: weekly goal, what needs attention, numbers.

export function WeeklyGoal({ data, today }: { data: TrackerData; today: Day }) {
  const progress = weeklyProgress(data.jobs, today, data.weeklyGoal);
  const [goal, setGoal] = useState(String(data.weeklyGoal));
  const [, startTransition] = useTransition();

  function saveGoal() {
    const value = Math.round(Number(goal));
    if (value >= 1 && value <= 200 && value !== data.weeklyGoal) startTransition(() => setWeeklyGoal(value));
    else setGoal(String(data.weeklyGoal));
  }

  return (
    <div className="box">
      <h3>יעד שבועי</h3>
      <div className="gl">
        <b className="big">{progress.count}</b>
        <span>הגשות השבוע מתוך</span>
        <input
          className="input"
          type="number"
          min={1}
          max={200}
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          onBlur={saveGoal}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          aria-label="יעד הגשות לשבוע"
        />
      </div>
      <div className={`bar${progress.done ? " done" : ""}`}>
        <div style={{ width: `${progress.percent}%` }} />
      </div>
      <span className="warn">
        {progress.done
          ? "היעד הושג השבוע. כל הכבוד!"
          : `נשארו ${progress.goal - progress.count} הגשות${progress.daysLeft > 0 ? ` ו-${progress.daysLeft} ימים` : " והיום הוא היום האחרון"} · השבוע מתחיל ביום ראשון`}
      </span>
    </div>
  );
}

type Notify = (text: string, undo?: () => void) => void;

export function Attention({ data, today, openJob, notify }: { data: TrackerData; today: Day; openJob: (id: string) => void; notify: Notify }) {
  // ✓ and ✕ hide the row at once; the server catches up behind.
  const [hidden, hide] = useOptimistic(new Set<string>(), (set, key: string) => new Set(set).add(key));
  const [, startTransition] = useTransition();
  const rowKey = (item: AttentionItem) => `${item.job.id}|${item.key}`;
  const items = attentionItems(data.jobs, today)
    .filter((i) => !hidden.has(rowKey(i)))
    .slice(0, 12);

  function done(item: AttentionItem) {
    if (item.kind === "lesson") return openJob(item.job.id); // written in the job
    const kind = item.kind;
    startTransition(async () => {
      hide(rowKey(item));
      const result = await completeTask(item.job.id, kind);
      if (!result) return;
      const text = kind === "wish" ? `${item.job.company}: הוגש ✓` : `${item.job.company}: בוצע ✓`;
      notify(text, () => startTransition(() => undoTask(item.job.id, result.before, result.eventId)));
    });
  }
  // On a phone, ⋯ instead of ○ and ✕ (Neta, 21.12.2026): one small menu,
  // under the button (or above it, low on the screen).
  const menu = useRef<HTMLDivElement>(null);
  const [menuFor, setMenuFor] = useState<AttentionItem | null>(null);
  function openMenu(item: AttentionItem, button: HTMLElement) {
    const pop = menu.current;
    if (!pop) return;
    setMenuFor(item);
    const r = button.getBoundingClientRect();
    const width = Math.min(260, window.innerWidth - 16);
    const low = r.bottom > window.innerHeight * 0.55;
    pop.style.top = low ? "auto" : `${r.bottom + 6}px`;
    pop.style.bottom = low ? `${window.innerHeight - r.top + 6}px` : "auto";
    pop.style.left = `${Math.max(8, Math.min(r.right - width, window.innerWidth - width - 8))}px`;
    pop.showPopover();
  }
  function fromMenu(action: (item: AttentionItem) => void) {
    menu.current?.hidePopover();
    if (menuFor) action(menuFor);
  }

  function dismiss(item: AttentionItem) {
    startTransition(async () => {
      hide(rowKey(item));
      await dismissTask(item.job.id, item.key);
      notify(`${item.job.company}: הוסר`, () => startTransition(() => dismissTask(item.job.id, item.key, true)));
    });
  }

  return (
    <div className="box">
      <h3>מה דורש טיפול</h3>
      {items.length === 0 ? (
        <p className="warn">אין כרגע משהו שמחכה לך. כשיש תאריך לצעד הבא, או הגשה בלי תשובה 10 ימים, זה יופיע כאן.</p>
      ) : (
        // A compact row per item, like StudyPlan's tasks (Neta, 21.12.2026):
        // "company · task" with a colored tag of when (red now, yellow soon,
        // gray later), and the role under it. ○ "בוצע" before it, ✕ "לא
        // רלוונטי" after it: the system suggests, it doesn't force.
        <ul className="todos">
          {items.map((item) => {
            const name = `${item.job.company}: ${item.task}`;
            return (
              <SwipeRow key={rowKey(item)} onDone={() => done(item)} onDismiss={() => dismiss(item)}>
                <button className="tick" onClick={() => done(item)} aria-label={`בוצע: ${name}`} title="בוצע">
                  <Icon name="check" />
                </button>
                <button className="todo" onClick={() => openJob(item.job.id)}>
                  <span className="what"><b>{item.job.company}</b> · {item.task}</span>
                  <span className={`when lvl-${item.level}`}>{item.when}</span>
                  {item.job.role && <small>{item.job.role}</small>}
                </button>
                <button className="untick" onClick={() => dismiss(item)} aria-label={`לא רלוונטי: ${name}`} title="לא רלוונטי">
                  <Icon name="x" />
                </button>
                <button className="more" onClick={(e) => openMenu(item, e.currentTarget)} aria-haspopup="menu" aria-label={`אפשרויות: ${name}`}>
                  <Icon name="more" />
                </button>
              </SwipeRow>
            );
          })}
        </ul>
      )}
      <div ref={menu} id="task-menu" className="task-menu" popover="auto" role="menu" aria-label="אפשרויות למשימה">
        <button role="menuitem" onClick={() => fromMenu(done)}>
          <Icon name="check" />
          <span>סמן כהושלם<small>או החלקה ימינה</small></span>
        </button>
        <button role="menuitem" onClick={() => fromMenu(dismiss)}>
          <Icon name="x" />
          <span>לא רלוונטי<small>או החלקה שמאלה</small></span>
        </button>
      </div>
    </div>
  );
}

// A row of "מה דורש טיפול" that a finger can swipe, like in the iPhone's Mail
// (Neta, 21.12.2026): right = ✓ "בוצע", left = ✕ "לא רלוונטי", past
// SWIPE_AT pixels; the color behind the row says which. Only touch: a
// mouse uses the buttons. Up and down stays the page's scroll
// (touch-action: pan-y), and a swipe never also opens the job.
const SWIPE_AT = 90;

function SwipeRow({ onDone, onDismiss, children }: { onDone: () => void; onDismiss: () => void; children: ReactNode }) {
  const [dx, setDx] = useState(0);
  const drag = useRef<{ x: number; y: number; sideways: boolean | null } | null>(null);
  const swiped = useRef(false);

  return (
    <li
      className="todo-row swipe"
      data-dir={dx > 0 ? "done" : dx < 0 ? "drop" : undefined}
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
        if (d.sideways) setDx(mx);
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        if (!d?.sideways) return setDx(0);
        swiped.current = true;
        if (dx >= SWIPE_AT) onDone();
        else if (dx <= -SWIPE_AT) onDismiss();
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
        <Icon name={dx > 0 ? "check" : "x"} />
        {dx > 0 ? "בוצע" : "לא רלוונטי"}
      </span>
      <div className="swipe-in" style={dx ? { translate: `${dx}px 0`, transition: "none" } : undefined}>
        {children}
      </div>
    </li>
  );
}

export function Numbers({ data }: { data: TrackerData }) {
  const numbers = summary(data.jobs);
  return (
    <div className="box">
      <h3>במספרים</h3>
      <div className="kpis">
        <div><b className="big">{numbers.applied}</b><span>הגשות</span></div>
        <div><b className="big">{numbers.inProcess}</b><span>בתהליך</span></div>
        <div><b className="big">{numbers.responseRate}%</b><span>קיבלו מענה חיובי</span></div>
      </div>
    </div>
  );
}
