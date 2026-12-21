"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition, type CSSProperties } from "react";
import { setPinned } from "@/app/actions";
import type { JobStatus } from "@/generated/prisma/enums";
import { relativeDay, shortDay, type Day } from "@/lib/dates";
import { sortJobs, type Sort } from "@/lib/sort";
import { isClosed, STATUSES } from "@/lib/statuses";
import type { JobView } from "@/lib/types";
import { Icon, StatusPill } from "@/components/ui";

// "כל ההגשות": the pipeline bar, the filter menu and the jobs as cards (grid or list).

type Filter = "active" | "all" | JobStatus;
type View = "grid" | "list";

// Cards side by side (grid) or one under the other (list). The choice is kept on
// this device. Until there is one ("auto"), CSS decides: a list on a phone and
// a grid on a computer, right from the first paint.
const VIEW_KEY = "jobs-view";

// A pushpin: outlined, or filled when the job is pinned (like semel-web).
export const PinIcon = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
    <path d="M9 3h6l-1 6 3 3v2H7v-2l3-3z" />
    <path d="M12 14v7" />
  </svg>
);

type Choice = { value: Filter; label: string; n: number; color?: string };

// "סינון לפי: בתהליך 7": one button that opens the full list of statuses, each
// with its color dot and count. Closes on a choice, Esc or a tap outside.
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
        {current.color && <span className="dot" style={{ background: current.color }} />}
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
              <span className="dot" style={c.color ? { background: c.color } : { boxShadow: "none" }} />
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
  const [sort, setSort] = useState<Sort>("updated");
  const [chosen, setChosen] = useState<View | null>(null);
  const view = chosen ?? "auto";
  useEffect(() => {
    try {
      const saved = localStorage.getItem(VIEW_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the browser's storage once
      if (saved === "grid" || saved === "list") setChosen(saved);
    } catch {}
  }, []);
  const choose = (v: View) => {
    setChosen(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {}
  };

  const count = (s: JobStatus) => jobs.filter((j) => j.status === s).length;
  const chips: Choice[] = [
    { value: "active", label: "בתהליך", n: jobs.filter((j) => !isClosed(j.status)).length },
    { value: "all", label: "הכול", n: jobs.length },
    ...STATUSES.map((s) => ({ value: s.value, label: s.label, n: count(s.value), color: s.color })),
  ];
  const visible = sortJobs(
    jobs.filter((j) => (filter === "all" ? true : filter === "active" ? !isClosed(j.status) : j.status === filter)),
    sort,
  );

  return (
    <section aria-labelledby="list-title">
      <div className="sec-h">
        <h2 id="list-title">כל ההגשות</h2>
        {/* Adding a job lives with the jobs (Neta's choice, 21.12.2026), not in the header. */}
        <button className="btn pri new-job" onClick={addJob}><Icon name="plus" /> משרה חדשה</button>
        <div className="tools">
          <select className="input" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="מיון">
            <option value="updated">עודכן לאחרונה</option>
            <option value="applied">תאריך הגשה</option>
            <option value="company">שם חברה</option>
            <option value="status">סטטוס</option>
          </select>
          <div className={`view ${view}`} role="group" aria-label="תצוגה">
            <button type="button" className="g" aria-pressed={chosen ? chosen === "grid" : undefined} onClick={() => choose("grid")} title="קוביות" aria-label="קוביות">
              <Icon name="grid" />
            </button>
            <button type="button" className="l" aria-pressed={chosen ? chosen === "list" : undefined} onClick={() => choose("list")} title="רשימה" aria-label="רשימה">
              <Icon name="rows" />
            </button>
          </div>
        </div>
      </div>
      <div className="pipe" aria-hidden="true">
        {STATUSES.filter((s) => count(s.value)).map((s) => (
          <div key={s.value} style={{ flex: count(s.value), "--c": s.color } as CSSProperties} title={s.label}>{count(s.value)}</div>
        ))}
      </div>
      <FilterMenu
        choices={chips.filter((c) => c.n || c.value === filter || c.value === "all" || c.value === "active")}
        filter={filter}
        setFilter={setFilter}
      />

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
            <button className="jc" onClick={() => openJob(j.id)}>
              <div className="tp">
                <span className="ic" aria-hidden="true">{j.company.trim().charAt(0)}</span>
                <span className="tags">
                  <StatusPill status={j.status} />
                </span>
              </div>
              <span className="co">{j.company}</span>
              {j.role && <span className="ro">{j.role}</span>}
              {j.nextStep && (
                <span className="next">
                  {j.nextDate && <b>{relativeDay(j.nextDate, today)}{j.nextTime && ` ${j.nextTime}`}: </b>}
                  {j.nextStep}
                </span>
              )}
              {(j.appliedOn || j.contactName || j.cvName) && (
                <span className="meta">
                  {j.appliedOn && <span>הוגש {shortDay(j.appliedOn)} · {relativeDay(j.appliedOn, today)}</span>}
                  {j.contactName && <span>איש קשר: {j.contactName}</span>}
                  {j.cvName && <span>קו״ח: {j.cvName}</span>}
                </span>
              )}
              <span className="go">לכרטיס המשרה ←</span>
            </button>
            <PinButton company={j.company} on={j.starred} toggle={() => pin(j.id, !j.starred)} />
            </div>
          ))}
        </div>
      )}
    </section>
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
