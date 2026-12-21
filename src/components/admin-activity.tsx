"use client";

import { useState, type CSSProperties } from "react";
import { adminDeleteUser, adminResetActivity, adminResetDay } from "@/app/actions";
import { Icon, Modal } from "@/components/ui";
import { formatMinutes, LENGTHS, monthCells, monthStart, type DaySummary } from "@/lib/activity";
import { dayToDate, shortDay, type Day } from "@/lib/dates";

// The parts of /admin that react to clicks: the calendar of visits, the bin
// next to each user, and the two resets (one day, or everything).

const DAY_LETTERS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
const number = new Intl.NumberFormat("he-IL");
const people = (n: number) => (n === 1 ? "אדם אחד" : `${number.format(n)} אנשים`);
const monthName = (day: Day) =>
  new Intl.DateTimeFormat("he-IL", { month: "long", year: "numeric", timeZone: "UTC" }).format(dayToDate(day));
const longDay = (day: Day) =>
  new Intl.DateTimeFormat("he-IL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(dayToDate(day));

// A month: in each day how many people came (the more, the stronger the
// blue). Choosing a day shows how long they stayed.
export function ActivityCalendar({ days, today }: { days: DaySummary[]; today: Day }) {
  const thisMonth = monthStart(today);
  const [month, setMonth] = useState(thisMonth);
  const [selected, setSelected] = useState(today);
  const byDay = new Map(days.map((d) => [d.day, d]));
  const first = days.reduce((min, d) => (d.day < min ? d.day : min), thisMonth);
  const cells = monthCells(month);
  const most = Math.max(1, ...cells.map((day) => (day && byDay.get(day)?.people) || 0));

  function go(offset: number) {
    const next = monthStart(month, offset);
    setMonth(next);
    // Open on today, or on the month's last day with visits.
    const withVisits = days.map((d) => d.day).filter((d) => monthStart(d) === next).sort();
    setSelected(next === thisMonth ? today : (withVisits.at(-1) ?? next));
  }

  return (
    <div className="box">
      <div className="act-head">
        <h3>כניסות לאתר</h3>
        <div className="act-resets">
          <ResetDayButton day={selected} disabled={!byDay.has(selected)} />
          <ResetActivityButton />
        </div>
      </div>
      <div className="act-cols">
        <div>
          <div className="act-month">
            <button className="btn" disabled={month <= monthStart(first)} onClick={() => go(-1)}>הקודם</button>
            <b aria-live="polite">{monthName(month)}</b>
            <button className="btn" disabled={month === thisMonth} onClick={() => go(1)}>הבא</button>
          </div>
          <div className="act-cal">
            {DAY_LETTERS.map((letter) => <span key={letter} className="wd" aria-hidden="true">{letter}</span>)}
            {cells.map((day, i) => {
              if (!day) return <span key={`empty${i}`} />;
              const count = byDay.get(day)?.people ?? 0;
              return (
                <button
                  key={day}
                  className={`act-day${day === today ? " today" : ""}`}
                  disabled={day > today}
                  aria-pressed={day === selected}
                  aria-label={`${longDay(day)}: ${count ? people(count) : "אין כניסות"}`}
                  title={count ? people(count) : undefined}
                  style={{ "--a": count ? `${Math.round(10 + (35 * count) / most)}%` : "0%" } as CSSProperties}
                  onClick={() => setSelected(day)}
                >
                  <small>{Number(day.slice(8))}</small>
                  <b>{count ? number.format(count) : ""}</b>
                </button>
              );
            })}
          </div>
        </div>
        <DayDetails day={selected} summary={byDay.get(selected)} />
      </div>
      <p className="warn">
        הכניסות נשמרות בלי שם, ואי אפשר לראות של מי כל אחת. דקה נספרת כשהאתר פתוח ועל המסך, והכניסות שלך לא נספרות.
      </p>
    </div>
  );
}

// One day: how many came, and how many of them stayed how long.
function DayDetails({ day, summary }: { day: Day; summary?: DaySummary }) {
  if (!summary) {
    return (
      <div className="act-detail">
        <h4>{longDay(day)}</h4>
        <p className="warn">אף אחד לא נכנס ביום הזה.</p>
      </div>
    );
  }
  const most = Math.max(...summary.lengths.map((l) => l.members + l.guests));
  return (
    <div className="act-detail" aria-live="polite">
      <h4>{longDay(day)}</h4>
      <p className="act-sum">
        <b className="big">{number.format(summary.people)}</b> {summary.people === 1 ? "נכנס/ה" : "נכנסו"}
        {summary.people > 1 && <span>חצי מהם היו באתר עד {formatMinutes(summary.median)}</span>}
      </p>
      <ul className="act-key">
        <li><i className="m" />משתמשים רשומים: {number.format(summary.people - summary.guests)}</li>
        <li><i className="g" />דמו: {number.format(summary.guests)}</li>
      </ul>
      <h5>כמה זמן היו באתר</h5>
      <dl className="act-bars">
        {LENGTHS.map(({ label }, i) => {
          const { members, guests } = summary.lengths[i];
          return (
            <div key={label} title={`${label}: ${number.format(members)} רשומים, ${number.format(guests)} דמו`}>
              <dt>{label}</dt>
              <dd>
                <span className="track" aria-hidden="true">
                  {members > 0 && <i className="m" style={{ width: `${(100 * members) / most}%` }} />}
                  {guests > 0 && <i className="g" style={{ width: `${(100 * guests) / most}%` }} />}
                </span>
                <b>{number.format(members + guests)}</b>
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

export function DeleteUserButton({ person }: { person: { id: string; name: string; isAdmin: boolean } }) {
  const [open, setOpen] = useState(false);
  if (person.isAdmin) return null;
  return (
    <>
      <button className="ib" aria-label={`מחיקת ${person.name}`} title="מחיקה" onClick={() => setOpen(true)}>
        <Icon name="trash" />
      </button>
      {open && (
        <ConfirmDialog title={`למחוק את ${person.name}?`} yes="כן, למחוק לתמיד" action={() => adminDeleteUser(person.id)} onClose={() => setOpen(false)}>
          <b>המחיקה לא ניתנת לשחזור.</b> החשבון וכל מה שבו יימחקו לתמיד: המשרות, הקבצים, קורות החיים, אנשי
          הקשר והתשובות.
        </ConfirmDialog>
      )}
    </>
  );
}

function ResetActivityButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn danger" onClick={() => setOpen(true)}>איפוס הכול</button>
      {open && (
        <ConfirmDialog title="לאפס את כל הכניסות?" yes="כן, לאפס הכול" action={adminResetActivity} onClose={() => setOpen(false)}>
          <b>האיפוס לא ניתן לשחזור.</b> כל הכניסות והזמנים יימחקו, בכל החודשים. החשבונות עצמם נשארים.
        </ConfirmDialog>
      )}
    </>
  );
}

// Only the day chosen in the calendar. Its date is on the button, because the
// day's details can be far below it on a phone. Off when nobody came that day.
function ResetDayButton({ day, disabled }: { day: Day; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn danger" disabled={disabled} onClick={() => setOpen(true)}>איפוס {shortDay(day)}</button>
      {open && (
        <ConfirmDialog title={`לאפס את ${longDay(day)}?`} yes="כן, לאפס את היום" action={() => adminResetDay(day)} onClose={() => setOpen(false)}>
          <b>האיפוס לא ניתן לשחזור.</b> הכניסות והזמנים של היום הזה בלבד יימחקו. שאר הימים והחשבונות נשארים.
        </ConfirmDialog>
      )}
    </>
  );
}

// "ביטול" is first, so the dialog gives it the focus and Enter doesn't delete.
function ConfirmDialog({ title, yes, action, onClose, children }: {
  title: string;
  yes: string;
  action: () => Promise<{ ok: true } | { ok: false; error: string }>;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    setBusy(true);
    setError("");
    const result = await action().catch(() => ({ ok: false as const, error: "זה לא הצליח. נסי שוב בעוד רגע." }));
    if (result.ok) return onClose();
    setBusy(false);
    setError(result.error);
  }

  return (
    <Modal onClose={onClose} small confirm>
      <div className="in del-confirm">
        <h2>{title}</h2>
        <p className="del-warn" role="alert">{children}</p>
        {error && <p className="auth-err" role="alert">{error}</p>}
        <div className="foot">
          <button className="btn" onClick={onClose}>ביטול</button>
          <button className="btn del-yes" disabled={busy} onClick={run}>{busy ? "רגע…" : yes}</button>
        </div>
      </div>
    </Modal>
  );
}
