"use client";

import { useState, useTransition } from "react";
import { setWeeklyGoal } from "@/app/actions";
import { attentionItems } from "@/lib/attention";
import type { Day } from "@/lib/dates";
import { summary, weeklyProgress } from "@/lib/stats";
import type { TrackerData } from "@/lib/types";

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

export function Attention({ data, today, openJob }: { data: TrackerData; today: Day; openJob: (id: string) => void }) {
  const items = attentionItems(data.jobs, today).slice(0, 12);
  return (
    <div className="box">
      <h3>מה דורש טיפול</h3>
      {items.length === 0 ? (
        <p className="warn">אין כרגע משהו שמחכה לך. כשיש תאריך לצעד הבא, או הגשה בלי תשובה 10 ימים, זה יופיע כאן.</p>
      ) : (
        // One shape for every item, all lines starting at the same edge: the
        // time as a tag on top, the company, what to do, the role.
        <ul className="todos">
          {items.map((item) => (
            <li key={`${item.job.id}:${item.task}`}>
              <button className={`todo${item.urgent ? " urgent" : ""}`} onClick={() => openJob(item.job.id)}>
                <span className="when">{item.when}</span>
                <b className="co">{item.job.company}</b>
                <span className="task">{item.task}</span>
                {item.job.role && <small>{item.job.role}</small>}
                <svg className="go" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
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
