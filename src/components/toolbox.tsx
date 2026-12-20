"use client";

import { useState, useTransition } from "react";
import { addCommonQuestions } from "@/app/actions";
import { addDays, numericDay, shortDay, weekStart, type Day } from "@/lib/dates";
import { jobsOfContact } from "@/lib/search";
import { cvStats, sentOn } from "@/lib/stats";
import { isClosed } from "@/lib/statuses";
import type { TrackerData } from "@/lib/types";
import { Icon, StatusPill } from "@/components/ui";
import type { ItemKind } from "@/components/item-form";
import { CvFile, NewCvFromFile } from "@/components/job-files";

// "ארגז הכלים": the week's calendar, ready answers, contacts, CV versions
// and lessons, as tabs.

const TABS = [
  ["week", "יומן השבוע"],
  ["answers", "תשובות מוכנות"],
  ["contacts", "אנשי קשר"],
  ["cvs", "גרסאות קו״ח"],
  ["lessons", "לקחים"],
] as const;

type Tab = (typeof TABS)[number][0];
const DAY_NAMES = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];

type Props = {
  data: TrackerData;
  today: Day;
  openJob: (id: string) => void;
  editItem: (kind: ItemKind, id: string | null) => void;
};

export function Toolbox({ data, today, openJob, editItem }: Props) {
  const [tab, setTab] = useState<Tab>("week");
  return (
    <section className="band tools" aria-labelledby="tools-title">
      <div className="wrap">
        <h2 id="tools-title">ארגז הכלים</h2>
        <div className="tabs" role="tablist">
          {TABS.map(([value, label]) => (
            <button key={value} role="tab" aria-selected={tab === value} className="btn" onClick={() => setTab(value)}>
              {label}
            </button>
          ))}
        </div>
        <div role="tabpanel">
          {tab === "week" && <Week data={data} today={today} openJob={openJob} />}
          {tab === "answers" && <Answers data={data} editItem={editItem} />}
          {tab === "contacts" && <Contacts data={data} openJob={openJob} editItem={editItem} />}
          {tab === "cvs" && <Cvs data={data} editItem={editItem} />}
          {tab === "lessons" && <Lessons data={data} openJob={openJob} />}
        </div>
      </div>
    </section>
  );
}

function Week({ data, today, openJob }: Pick<Props, "data" | "today" | "openJob">) {
  const [offset, setOffset] = useState(0);
  const start = weekStart(today, offset);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const label = { 0: "השבוע", 1: "שבוע הבא", [-1]: "שבוע שעבר" }[offset];

  return (
    <>
      <div className="ph">
        <h3>{label ? `${label} · ` : ""}{shortDay(days[0])} – {shortDay(days[6])}</h3>
        <div className="r">
          <button className="btn" onClick={() => setOffset((o) => o - 1)}>→ הקודם</button>
          {offset !== 0 && <button className="btn" onClick={() => setOffset(0)}>היום</button>}
          <button className="btn" onClick={() => setOffset((o) => o + 1)}>הבא ←</button>
        </div>
      </div>
      <div className="cal">
        {days.map((day, i) => {
          const events = data.jobs
            .filter((j) => j.nextDate === day && !isClosed(j.status))
            .sort((a, b) => (a.nextTime || "99").localeCompare(b.nextTime || "99"));
          const sent = sentOn(data.jobs, day);
          return (
            <div key={day} className={`day${day === today ? " today" : ""}${events.length || day === today ? "" : " none"}`}>
              <h4>
                <span>{DAY_NAMES[i]} {numericDay(day)}</span>
                {sent > 0 && <small>{sent === 1 ? "הגשה אחת" : `${sent} הגשות`}</small>}
              </h4>
              {events.map((j) => (
                <button key={j.id} className="ev" onClick={() => openJob(j.id)}>
                  <b>{j.nextTime && `${j.nextTime} · `}{j.company}</b>
                  {j.nextStep || j.role}
                </button>
              ))}
            </div>
          );
        })}
      </div>
      <p className="warn" style={{ marginTop: 8 }}>ביומן מופיעות משרות שיש להן תאריך ב&quot;הצעד הבא&quot;. בטלפון מוצגים רק ימים עם אירועים.</p>
    </>
  );
}

function Answers({ data, editItem }: Pick<Props, "data" | "editItem">) {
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
        <p className="warn">כותבים פעם אחת תשובה טובה, והיא מופיעה ככפתור ליד שורת החיפוש, כדי לשלוף אותה באמצע שיחה.</p>
      ) : (
        data.answers.map((a) => (
          <details key={a.id} className="qa-item">
            <summary>{a.question}</summary>
            <p className={a.answer ? "" : "no"}>{a.answer || "עוד לא נכתבה תשובה"}</p>
            <button className="btn sm" onClick={() => editItem("answer", a.id)}>עריכה</button>
          </details>
        ))
      )}
    </>
  );
}

function Contacts({ data, openJob, editItem }: Pick<Props, "data" | "openJob" | "editItem">) {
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
          משרה מקושרת לאיש קשר כשהשם או הטלפון שלו מופיעים בשדה &quot;מגייס/ת&quot; של המשרה. מתקשר/ת מגייס/ת מחברת השמה? החיפוש למעלה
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

function Cvs({ data, editItem }: Pick<Props, "data" | "editItem">) {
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

function Lessons({ data, openJob }: Pick<Props, "data" | "openJob">) {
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
