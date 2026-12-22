"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { setPinned } from "@/app/actions";
import type { JobStatus } from "@/generated/prisma/enums";
import { relativeDay, shortWeekday, urgency, type Day } from "@/lib/dates";
import { sortJobs, type JobOrder } from "@/lib/sort";
import { isClosed, STATUSES, type StatusIconName } from "@/lib/statuses";
import type { JobView } from "@/lib/types";
import { Icon, StatusPill } from "@/components/ui";
import { Slide } from "@/components/slide";

// "כל ההגשות": the filter menu and the jobs as cards (grid or list).

type Filter = "active" | "all" | JobStatus;
type View = "grid" | "list";

// Cards side by side (grid) or one under the other (list). The choice is kept on
// this device. Until there is one ("auto"), CSS decides: a list on a phone and
// a grid on a computer, right from the first paint.
const VIEW_KEY = "jobs-view";
const ORDER_KEY = "jobs-order"; // also kept on this device
const ORDER_LABEL: Record<JobOrder, string> = { urgent: "לפי דחיפות", recent: "עודכן לאחרונה" };

// A pushpin: outlined, or filled when the job is pinned (like semel-web).
export const PinIcon = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
    <path d="M9 3h6l-1 6 3 3v2H7v-2l3-3z" />
    <path d="M12 14v7" />
  </svg>
);

type Choice = { value: Filter; label: string; n: number; color?: string; icon?: StatusIconName };

const ChoiceIcon = ({ choice: c }: { choice: Choice }) =>
  c.icon ? <span className="st-ic" style={{ color: c.color }}><Icon name={c.icon} /></span> : null;

// "סינון לפי: בתהליך 7": one button that opens the full list of statuses, each
// with its sign and count. Closes on a choice, Esc or a tap outside.
function FilterMenu({ choices, filter, setFilter }: { choices: Choice[]; filter: Filter; setFilter: (f: Filter) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const current = choices.find((c) => c.value === filter) ?? choices[0];

  return (
    <div className="fmenu" ref={box}>
      <button ref={button} type="button" className="btn chip" aria-expanded={open} aria-controls="filter-list" onClick={() => setOpen(!open)}>
        <span className="lbl">סינון לפי:</span>
        <ChoiceIcon choice={current} />
        {current.label} <b>{current.n}</b>
        <Icon name="chevron" />
      </button>
      {open && (
        <div id="filter-list" className="fmenu-list" role="group" aria-label="סינון לפי סטטוס">
          {choices.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={filter === c.value}
              onClick={() => {
                setFilter(c.value);
                setOpen(false);
                button.current?.focus();
              }}
            >
              <span className="sg"><ChoiceIcon choice={c} /></span>
              {c.label}
              <b>{c.n}</b>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function JobList({ jobs: saved, today, openJob, addJob }: { jobs: JobView[]; today: Day; openJob: (id: string) => void; addJob: () => void }) {
  // 📌 moves a job to the top at once; the server catches up behind.
  const [jobs, pinLocally] = useOptimistic(saved, (list, change: { id: string; on: boolean }) =>
    list.map((j) => (j.id === change.id ? { ...j, starred: change.on } : j)),
  );
  const [, startTransition] = useTransition();
  const pin = (id: string, on: boolean) =>
    startTransition(async () => {
      pinLocally({ id, on });
      await setPinned(id, on);
    });
  const [filter, setFilter] = useState<Filter>("active");
  const [chosen, setChosen] = useState<View | null>(null);
  const [order, setOrder] = useState<JobOrder>("urgent");
  const other: JobOrder = order === "urgent" ? "recent" : "urgent";
  const view = chosen ?? "auto";
  useEffect(() => {
    try {
      const saved = localStorage.getItem(VIEW_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the browser's storage once
      if (saved === "grid" || saved === "list") setChosen(saved);
      if (localStorage.getItem(ORDER_KEY) === "recent") setOrder("recent");
    } catch {}
  }, []);
  const choose = (v: View) => {
    setChosen(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {}
  };

  const chooseOrder = (o: JobOrder) => {
    setOrder(o);
    try {
      localStorage.setItem(ORDER_KEY, o);
    } catch {}
  };

  const count = (s: JobStatus) => jobs.filter((j) => j.status === s).length;
  const chips: Choice[] = [
    { value: "active", label: "בתהליך", n: jobs.filter((j) => !isClosed(j.status)).length },
    { value: "all", label: "הכול", n: jobs.length },
    ...STATUSES.map((s) => ({ value: s.value, label: s.label, n: count(s.value), color: s.color, icon: s.icon })),
  ];
  const visible = sortJobs(
    jobs.filter((j) => (filter === "all" ? true : filter === "active" ? !isClosed(j.status) : j.status === filter)),
    order,
  );

  return (
    <section aria-labelledby="list-title">
      {/* Neta's layout (21.12.2026): the title with the filter and the
          grid/list switch on its row, and "משרה חדשה" under the title. On a
          phone the three don't fit in one row, so the filter goes down beside
          the button. */}
      <div className="list-head">
        <h2 id="list-title">כל ההגשות</h2>
        <button className="btn pri chip new-job" onClick={addJob}><Icon name="plus" /> משרה חדשה</button>
        <FilterMenu
          choices={chips.filter((c) => c.n || c.value === filter || c.value === "all" || c.value === "active")}
          filter={filter}
          setFilter={setFilter}
        />
        <Slide className={`view ${view}`} role="group" aria-label="תצוגה">
          <button type="button" className="g" aria-pressed={chosen ? chosen === "grid" : undefined} onClick={() => choose("grid")} title="קוביות" aria-label="קוביות">
            <Icon name="grid" />
          </button>
          <button type="button" className="l" aria-pressed={chosen ? chosen === "list" : undefined} onClick={() => choose("list")} title="רשימה" aria-label="רשימה">
            <Icon name="rows" />
          </button>
        </Slide>
      </div>

      {visible.length > 1 && (
        <button type="button" className="sort-b" aria-label={`הסדר: ${ORDER_LABEL[order]}. להחליף: ${ORDER_LABEL[other]}`} title={`להחליף: ${ORDER_LABEL[other]}`} onClick={() => chooseOrder(other)}>
          <Icon name="sort" /> {ORDER_LABEL[order]}
        </button>
      )}

      {jobs.length === 0 ? (
        <div className="empty">
          <h3>עוד אין כאן משרות</h3>
          <ol>
            <li>להוסיף כל משרה ברגע ההגשה, עם גרסת הקו״ח ששלחת</li>
            <li>לעדכן סטטוס ולכתוב סיכום אחרי כל שיחה</li>
            <li>כשמתקשרים: להקליד בשורת החיפוש שם או מספר</li>
          </ol>
          <br />
          <button className="btn pri" onClick={addJob}><Icon name="plus" /> להוסיף את המשרה הראשונה</button>
        </div>
      ) : visible.length === 0 ? (
        <p className="warn" style={{ padding: "20px 0" }}>אין משרות בסינון הזה.</p>
      ) : (
        <div className={`jobs ${view}`}>
          {visible.map((j) => (
            <div key={j.id} className={`jc-w${j.starred ? " pinned" : ""}`}>
            <button className={`jc${isClosed(j.status) ? " closed" : ""}`} onClick={() => openJob(j.id)}>
              <CardBody job={j} today={today} />
            </button>
            <PinButton company={j.company} on={j.starred} toggle={() => pin(j.id, !j.starred)} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// What a card says (Neta, 21.12.2026, after a few rounds of sketches): the
// company, the role, the status, and the next step as in a calendar: a box with
// a strip on its side. Color says how soon it is; the sign says which status.
function CardBody({ job: j, today }: { job: JobView; today: Day }) {
  const next = !isClosed(j.status) && !!(j.nextStep || j.nextDate);
  const foot = [j.appliedOn && `הוגש ${relativeDay(j.appliedOn, today)}`, j.contactName].filter(Boolean).join(" · ");
  return (
    <>
      <span className="who">
        <span className="co">{j.company}</span>
        {j.role && <span className="ro">{j.role}</span>}
        <StatusPill status={j.status} />
      </span>
      {next && (
        <span className={`when u-${j.nextDate ? urgency(j.nextDate, today) : "later"}`}>
          {j.nextDate && (
            <span className="d">
              <b>{Number(j.nextDate.slice(8))}</b>
              <span>
                {[shortWeekday(j.nextDate), j.nextTime].filter(Boolean).join(", ")}
                <strong>{relativeDay(j.nextDate, today)}</strong>
              </span>
            </span>
          )}
          {j.nextStep && <span className="what">{j.nextStep}</span>}
        </span>
      )}
      {foot && <span className={`ft${next ? " extra" : ""}`}>{foot}</span>}
    </>
  );
}

// 📌 on a job: pinned jobs stay at the top of "כל ההגשות" (the `starred` column).
export function PinButton({ company, on, toggle }: { company: string; on: boolean; toggle: () => void }) {
  const label = on ? `ביטול נעיצה: ${company}` : `נעיצה בראש הרשימה: ${company}`;
  return (
    <button type="button" className={`pin${on ? " on" : ""}`} aria-pressed={on} aria-label={label} title={on ? "ביטול נעיצה" : "נעיצה בראש הרשימה"} onClick={toggle}>
      <PinIcon on={on} />
    </button>
  );
}
