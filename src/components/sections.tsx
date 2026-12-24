"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { addCommonQuestions, setAnswerLevel } from "@/app/actions";
import { filterByLevel, splitAnswers, type LevelFilter } from "@/lib/answers";
import { AnswerActs } from "@/components/ready-answers";
import { LEVELS } from "@/lib/interview";
import { LevelPill } from "@/components/interview";
import { addDays, daysBetween, numericDay, relativeDay, shortDay, weekStart, type Day } from "@/lib/dates";
import { sortJobs } from "@/lib/sort";
import { sentOn } from "@/lib/stats";
import { isClosed } from "@/lib/statuses";
import type { AnswerView, TrackerData } from "@/lib/types";
import { useChoices } from "@/components/choices";
import { Icon, StatusPill } from "@/components/ui";
import { Slide } from "@/components/slide";
import type { ItemKind } from "@/components/item-form";

// The sections of the other pages (once "ארגז הכלים"): the week's calendar
// (השבוע), ready answers and lessons (הכנה לראיון). tracker.tsx puts each on
// its page. CV versions: src/components/cvs.tsx. Contacts: src/components/contacts.tsx.

const DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
const DAY_LETTERS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];

// On a phone: three whole days that scroll sideways, or the whole week in
// seven narrow columns. The choice is kept on the device
// (src/components/choices.tsx).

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
  const { choices, choose } = useChoices();
  const span = choices["week-days"] ?? "3";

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

  const dated = data.jobs.filter((j) => j.nextDate && !isClosed(j.status));
  const nearest = sortJobs(dated.filter((j) => j.nextDate >= today).map((j) => ({ ...j, starred: false })), "urgent")[0];

  return (
    <>
      <div className="ph">
        <h3>{label ? `${label} · ` : ""}{shortDay(days[0])} – {shortDay(days[6])}</h3>
        <div className="cal-nav">
          <button className="prev" aria-label="השבוע הקודם" title="השבוע הקודם" onClick={() => setOffset((o) => o - 1)}><Icon name="chevron" /></button>
          <button className="next" aria-label="השבוע הבא" title="השבוע הבא" onClick={() => setOffset((o) => o + 1)}><Icon name="chevron" /></button>
          {offset !== 0 && <button className="btn" onClick={() => setOffset(0)}>היום</button>}
          <Slide as="span" className="seg span-pick" role="group" aria-label="כמה ימים לראות">
            <button aria-pressed={span === "3"} onClick={() => choose("week-days", "3")}>3 ימים</button>
            <button aria-pressed={span === "7"} onClick={() => choose("week-days", "7")}>שבוע</button>
          </Slide>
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
      {/* An empty week says so, and leads to the nearest event: three gray
          columns looked like the events were lost. */}
      {!dated.length ? (
        <p className="cal-none">משרה עם תאריך ב&quot;הצעד הבא&quot; תופיע כאן ביומן.</p>
      ) : !dated.some((j) => days.includes(j.nextDate)) && (
        <p className="cal-none">
          אין אירועים בשבוע הזה.{" "}
          {nearest && (
            <button onClick={() => setOffset(daysBetween(weekStart(today), weekStart(nearest.nextDate)) / 7)}>
              הקרוב ביותר: {nearest.company}, {relativeDay(nearest.nextDate, today)}{nearest.nextTime && ` ב-${nearest.nextTime}`}
            </button>
          )}
        </p>
      )}
    </>
  );
}

type AnswersProps = Pick<Props, "data" | "editItem"> & { notify: (text: string, undo?: () => void) => void };

export function Answers({ data, editItem, notify }: AnswersProps) {
  const [pending, startTransition] = useTransition();
  const { ready } = splitAnswers(data.answers);
  return (
    <>
      <div className="ph">
        <h3>שאלות שחוזרות בכל ראיון</h3>
        <button className="add-b" aria-label="תשובה חדשה" title="תשובה חדשה" onClick={() => editItem("answer", null)}><Icon name="plus" /></button>
      </div>
      {ready.length === 0 ? (
        <>
          <p className="warn">כותבים פעם אחת תשובה טובה, והיא מחכה בכל משרה פתוחה, תחת &quot;שאלות נפוצות בראיון&quot;, כדי להתכונן לשיחה.</p>
          <button className="btn sl" style={{ marginTop: 12 }} disabled={pending} onClick={() => startTransition(() => addCommonQuestions())}>
            להוסיף 9 שאלות נפוצות
          </button>
        </>
      ) : (
        <QuestionList answers={ready} editItem={editItem} notify={notify} />
      )}
    </>
  );
}

// What practice interviews asked, apart from the answers above, so they don't
// mix. A good one can be moved there. Nothing until the first interview.
export function PracticeQuestions({ data, editItem, notify }: AnswersProps) {
  const { practice } = splitAnswers(data.answers);
  if (practice.length === 0) return null;
  return (
    <section className="box">
      <div className="ph"><h3>שאלות מהראיונות</h3></div>
      <QuestionList filterable answers={practice} editItem={editItem} notify={notify} />
    </section>
  );
}

function QuestionList({ answers, filterable = false, editItem, notify }: Omit<AnswersProps, "data"> & { answers: AnswerView[]; filterable?: boolean }) {
  const [pending, startTransition] = useTransition();
  const [picked, setFilter] = useState<LevelFilter>("all");
  const { counts } = filterByLevel(answers, "all");
  // The last question of a level moved to another one: back to all of them.
  const filter = picked !== "all" && counts[picked] === 0 ? "all" : picked;
  const { list } = filterByLevel(answers, filter);
  return (
    <>
      {filterable && LEVELS.some((l) => counts[l.value] > 0) && (
        <div className="qa lv-filter" role="group" aria-label="סינון לפי איך הלך">
          <button className="btn sm" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>הכול ({answers.length})</button>
          {LEVELS.map((l) => (
            <button key={l.value} className="btn sm" aria-pressed={filter === l.value} disabled={counts[l.value] === 0} onClick={() => setFilter(l.value)}>
              {l.label} ({counts[l.value]})
            </button>
          ))}
        </div>
      )}
      {list.map((a) => (
        <details key={a.id} className="qa-item">
          <summary>
            {a.starred && <span className="star" aria-label="מסומנת בכוכב">★ </span>}
            <span dir="auto">{a.question}</span>
            {a.level && <> <LevelPill level={a.level} /></>}
            {a.hidden && !a.level && <span className="warn"> (מוסתרת במשרה פתוחה)</span>}
          </summary>
          <p className={a.answer ? "" : "no"}>{a.answer || "עוד לא נכתבה תשובה"}</p>
          <div className="lv-pick" role="group" aria-label="איך הלך לי בשאלה הזו">
            <span className="warn">איך הלך?</span>
            {LEVELS.map((l) => (
              <button key={l.value} className="btn sm" aria-pressed={a.level === l.value} disabled={pending}
                onClick={() => startTransition(() => setAnswerLevel(a.id, a.level === l.value ? null : l.value))}>
                {l.label}
              </button>
            ))}
          </div>
          <AnswerActs answer={a} editAnswer={(id) => editItem("answer", id)} notify={notify} />
        </details>
      ))}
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
