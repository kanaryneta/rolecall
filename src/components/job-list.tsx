"use client";

import { useState } from "react";
import type { JobStatus } from "@/generated/prisma/enums";
import { relativeDay, shortDay, type Day } from "@/lib/dates";
import { isClosed, STATUSES } from "@/lib/statuses";
import type { JobView } from "@/lib/types";
import { Icon, StatusPill } from "@/components/ui";

// "כל ההגשות": the pipeline bar, filter chips and the list.

type Filter = "active" | "all" | JobStatus;
type Sort = "updated" | "applied" | "company" | "status";

function sortJobs(jobs: JobView[], sort: Sort) {
  const order = (s: JobStatus) => STATUSES.findIndex((x) => x.value === s);
  return [...jobs].sort((a, b) =>
    sort === "company" ? a.company.localeCompare(b.company, "he")
    : sort === "applied" ? b.appliedOn.localeCompare(a.appliedOn)
    : sort === "status" ? order(a.status) - order(b.status)
    : b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function JobList({ jobs, today, openJob, addJob }: { jobs: JobView[]; today: Day; openJob: (id: string) => void; addJob: () => void }) {
  const [filter, setFilter] = useState<Filter>("active");
  const [sort, setSort] = useState<Sort>("updated");

  const count = (s: JobStatus) => jobs.filter((j) => j.status === s).length;
  const chips: { value: Filter; label: string; n: number; color?: string }[] = [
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
        <select className="input" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="מיון">
          <option value="updated">עודכן לאחרונה</option>
          <option value="applied">תאריך הגשה</option>
          <option value="company">שם חברה</option>
          <option value="status">סטטוס</option>
        </select>
      </div>
      <div className="pipe" aria-hidden="true">
        {STATUSES.filter((s) => count(s.value)).map((s) => (
          <div key={s.value} style={{ flex: count(s.value), background: s.color }} title={s.label}>{count(s.value)}</div>
        ))}
      </div>
      <div className="chips">
        {chips
          .filter((c) => c.n || c.value === filter || c.value === "all" || c.value === "active")
          .map((c) => (
            <button key={c.value} className="btn chip" aria-pressed={filter === c.value} onClick={() => setFilter(c.value)}>
              {c.color && <span className="dot" style={{ background: c.color }} />}
              {c.label} <b>{c.n}</b>
            </button>
          ))}
      </div>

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
        visible.map((j) => (
          <button key={j.id} className="row" onClick={() => openJob(j.id)}>
            <div>
              <div className="co">{j.starred && <span className="star" title="משרת חלום">★ </span>}{j.company}</div>
              <div className="ro">{j.role}</div>
            </div>
            <StatusPill status={j.status} />
            <div className="meta">
              {j.appliedOn && <span>הוגש {shortDay(j.appliedOn)} · {relativeDay(j.appliedOn, today)}</span>}
              {j.contactName && <span>{j.contactName}</span>}
              {j.nextStep && (
                <span>
                  <b>הבא:</b> {j.nextStep}{j.nextDate && ` · ${shortDay(j.nextDate)}`}{j.nextTime && ` ${j.nextTime}`}
                </span>
              )}
            </div>
          </button>
        ))
      )}
    </section>
  );
}
