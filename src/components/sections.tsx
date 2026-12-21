"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { addCommonQuestions } from "@/app/actions";
import { orderAnswers } from "@/lib/answers";
import { AnswerActs } from "@/components/ready-answers";
import { addDays, numericDay, shortDay, weekStart, type Day } from "@/lib/dates";
import { jobsOfContact } from "@/lib/search";
import { cvStats, sentOn } from "@/lib/stats";
import { isClosed } from "@/lib/statuses";
import type { TrackerData } from "@/lib/types";
import { Icon, StatusPill } from "@/components/ui";
import type { ItemKind } from "@/components/item-form";
import { CvFile, NewCvFromFile } from "@/components/job-files";

// The sections of the other pages (once "ארגז הכלים"): the week's calendar
// (השבוע), CV versions (קו״ח), ready answers and lessons (הכנה לראיון), and
// contacts (אנשי קשר). tracker.tsx puts each on its page.

const DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
const DAY_LETTERS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];

// On a phone: three whole days that scroll sideways, or the whole week in
// seven narrow columns. Her choice is kept on the device.
type Span = "3" | "7";
const SPAN_KEY = "week-days";

type Props = {
  data: TrackerData;
  today: Day;
  openJob: (id: string) => void;
  editItem: (kind: ItemKind, id: string | null) => void;
};

export function WeekCalendar({ data, today, openJob }: Pick<Props, "data" | "today" | "openJob">) {
  const [offset, setOffset] = useState(0);
  const start = weekStart(today, offset);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const label = { 0: "השבוע", 1: "שבוע הבא", [-1]: "שבוע שעבר" }[offset];
  const cal = useRef<HTMLDivElement>(null);
  const [span, setSpan] = useState<Span>("3");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SPAN_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the browser's storage once
      if (saved === "3" || saved === "7") setSpan(saved);
    } catch {}
  }, []);
  const chooseSpan = (next: Span) => {
    setSpan(next);
    try {
      localStorage.setItem(SPAN_KEY, next);
    } catch {}
  };

  // On a phone the week shows three whole days and scrolls sideways: start at
  // today (this week) or at Sunday (another week). Only the calendar scrolls,
  // never the page. Once on the next frame, and again when the font has
  // arrived: on iPhone (21.12.2026) a single early scroll was undone and the
  // week opened on Sunday. (Not the CSS `scroll-initial-target`: Chrome also
  // scrolled the whole page down to the calendar with it.)
  useEffect(() => {
    const el = cal.current;
    if (!el) return;
    let live = true;
    const toStart = () => {
      if (!live || el.scrollWidth <= el.clientWidth) return;
      const first = el.querySelector<HTMLElement>(".day.today") ?? el.querySelector<HTMLElement>(".day");
      if (!first) return;
      // Right to left: a day's start is its right edge.
      const by = first.getBoundingClientRect().right - el.getBoundingClientRect().right;
      el.scrollTo({ left: el.scrollLeft + by, behavior: "instant" });
    };
    const frame = requestAnimationFrame(toStart);
    void document.fonts?.ready.then(toStart);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
    };
  }, [offset, span]);

  return (
    <>
      <div className="ph">
        <h3>{label ? `${label} · ` : ""}{shortDay(days[0])} – {shortDay(days[6])}</h3>
        <div className="r">
          <button className="btn" onClick={() => setOffset((o) => o - 1)}>→ הקודם</button>
          {offset !== 0 && <button className="btn" onClick={() => setOffset(0)}>היום</button>}
          <button className="btn" onClick={() => setOffset((o) => o + 1)}>הבא ←</button>
          <span className="seg span-pick" role="group" aria-label="כמה ימים לראות">
            <button aria-pressed={span === "3"} onClick={() => chooseSpan("3")}>3 ימים</button>
            <button aria-pressed={span === "7"} onClick={() => chooseSpan("7")}>שבוע</button>
          </span>
        </div>
      </div>
      <div className={`cal w${span}`} ref={cal}>
        {days.map((day, i) => {
          const events = data.jobs
            .filter((j) => j.nextDate === day && !isClosed(j.status))
            .sort((a, b) => (a.nextTime || "99").localeCompare(b.nextTime || "99"));
          const sent = sentOn(data.jobs, day);
          return (
            <div key={day} className={`day${day === today ? " today" : ""}`}>
              <h4>
                <span className="long">{DAY_NAMES[i]}</span>
                <span className="short" aria-hidden="true">{DAY_LETTERS[i]}</span>
                <span className="num">{numericDay(day)}</span>
                {sent > 0 && <small>{sent === 1 ? "הגשה אחת" : `${sent} הגשות`}</small>}
              </h4>
              {events.map((j) => (
                <button key={j.id} className="ev" onClick={() => openJob(j.id)}>
                  {j.nextTime && <span className="t">{j.nextTime}</span>}
                  <b>{j.company}</b>
                  <span>{j.nextStep || j.role}</span>
                </button>
              ))}
              {events.length === 0 && <span className="free" aria-label="אין אירועים">·</span>}
            </div>
          );
        })}
      </div>
      <p className="warn" style={{ marginTop: 8 }}>ביומן מופיעות משרות שיש להן תאריך ב&quot;הצעד הבא&quot;. בטלפון אפשר לבחור שלושה ימים (ושאר הימים בגלילה הצידה) או את כל השבוע.</p>
    </>
  );
}

export function Answers({ data, editItem, notify }: Pick<Props, "data" | "editItem"> & { notify: (text: string, undo?: () => void) => void }) {
  const [pending, startTransition] = useTransition();
  return (
    <>
      <div className="ph">
        <h3>שאלות שחוזרות בכל ראיון</h3>
        <div className="r">
          {data.answers.length === 0 && (
            <button className="btn sl" disabled={pending} onClick={() => startTransition(() => addCommonQuestions())}>
              להוסיף 9 שאלות נפוצות
            </button>
          )}
          <button className="btn" onClick={() => editItem("answer", null)}><Icon name="plus" /> תשובה חדשה</button>
        </div>
      </div>
      {data.answers.length === 0 ? (
        <p className="warn">כותבים פעם אחת תשובה טובה, והיא מחכה בתחתית עמוד המשרות, תחת &quot;תשובות מוכנות&quot;, כדי לשלוף אותה באמצע שיחה.</p>
      ) : (
        [...orderAnswers(data.answers).shown, ...orderAnswers(data.answers).hidden].map((a) => (
          <details key={a.id} className="qa-item">
            <summary>
              {a.starred && <span className="star" aria-label="מסומנת בכוכב">★ </span>}
              {a.question}
              {a.hidden && <span className="warn"> (מוסתרת בעמוד המשרות)</span>}
            </summary>
            <p className={a.answer ? "" : "no"}>{a.answer || "עוד לא נכתבה תשובה"}</p>
            <AnswerActs answer={a} editAnswer={(id) => editItem("answer", id)} notify={notify} />
          </details>
        ))
      )}
    </>
  );
}

export function Contacts({ data, openJob, editItem }: Pick<Props, "data" | "openJob" | "editItem">) {
  return (
    <>
      <div className="ph">
        <h3>מגייסים, חברות השמה ומפנים</h3>
        <div className="r">
          <button className="btn" onClick={() => editItem("contact", null)}><Icon name="plus" /> איש קשר חדש</button>
        </div>
      </div>
      {data.contacts.length === 0 ? (
        <p className="warn">
          משרה מקושרת לאיש קשר כשהשם או הטלפון שלו מופיעים בשדה &quot;מגייס/ת&quot; של המשרה. מתקשר/ת מגייס/ת מחברת השמה? החיפוש בעמוד המשרות
          ימצא אותו/ה ויראה את כל המשרות שהציע/ה.
        </p>
      ) : (
        <div className="cgrid">
          {data.contacts.map((c) => {
            const jobs = jobsOfContact(c, data.jobs);
            return (
              <div key={c.id} className="cc">
                <b>{c.name}</b>
                <span className="k">{[c.org, c.kind].filter(Boolean).join(" · ")}</span>
                {c.phone && <a href={`tel:${c.phone}`} dir="ltr" style={{ textAlign: "end" }}>{c.phone}</a>}
                {c.email && <span dir="ltr" style={{ textAlign: "end", overflowWrap: "anywhere" }}>{c.email}</span>}
                {c.notes && <span className="k">{c.notes}</span>}
                <div className="jb">
                  {jobs.length ? (
                    jobs.map((j) => (
                      <button key={j.id} className="btn sm" onClick={() => openJob(j.id)}>{j.company} · {j.role}</button>
                    ))
                  ) : (
                    <span className="k">אין עדיין משרות מקושרות</span>
                  )}
                </div>
                <button className="btn gh sm ed" onClick={() => editItem("contact", c.id)}>עריכה</button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

export function Cvs({ data, editItem }: Pick<Props, "data" | "editItem">) {
  return (
    <>
      <div className="ph">
        <h3>גרסאות קורות חיים</h3>
        <div className="r">
          <NewCvFromFile />
          <button className="btn" onClick={() => editItem("cv", null)}><Icon name="plus" /> גרסה חדשה בלי קובץ</button>
        </div>
      </div>
      {data.cvs.length === 0 ? (
        <p className="warn">אפשר להעלות כאן את קובץ קורות החיים (PDF או Word, עד 4 מ״ב). כל גרסה שמוסיפים כאן מופיעה לבחירה בטופס המשרה, ורואים לכמה משרות נשלחה וכמה מהן התקדמו. ככה יודעים איזו גרסה עובדת.</p>
      ) : (
        <div className="cgrid">
          {data.cvs.map((c) => {
            const stats = cvStats(c.name, data.jobs);
            return (
              <div key={c.id} className="cc">
                <b>{c.name}</b>
                {c.forRoles && <span className="k">ל: {c.forRoles}</span>}
                {c.notes && <span>{c.notes}</span>}
                <span className="k">
                  {stats.sent === 0 ? "עוד לא נשלחה" : stats.sent === 1 ? "נשלחה למשרה אחת" : `נשלחה ל-${stats.sent} משרות`}
                  {stats.sent > 0 && ` · ${stats.advanced} התקדמו`}
                </span>
                <CvFile cvId={c.id} file={c.file} link={c.link} />
                <button className="btn gh sm ed" onClick={() => editItem("cv", c.id)}>עריכה</button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

export function Lessons({ data, openJob }: Pick<Props, "data" | "openJob">) {
  const withLessons = data.jobs.filter((j) => j.learned);
  return (
    <>
      <div className="ph"><h3>מה למדתי מכל תהליך</h3></div>
      {withLessons.length === 0 ? (
        <p className="warn">אחרי דחייה, כרטיס המשרה מציע לכתוב מה למדת. כל הלקחים מתרכזים כאן, כדי לקרוא אותם לפני הראיון הבא.</p>
      ) : (
        withLessons.map((j) => (
          <details key={j.id} className="qa-item" open>
            <summary>{j.company} · {j.role} <StatusPill status={j.status} /></summary>
            <p>{j.learned}</p>
            <button className="btn sm" onClick={() => openJob(j.id)}>לכרטיס המשרה</button>
          </details>
        ))
      )}
    </>
  );
}
