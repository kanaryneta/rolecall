"use client";

import { useState, type CSSProperties } from "react";
import { adminDeleteUser, adminResetActivity } from "@/app/actions";
import { Icon, Modal } from "@/components/ui";
import { ACTIVITY_WEEKS, activityWeek, formatMinutes, type Person, type PersonDay } from "@/lib/activity";
import { addDays, numericDay, weekStart, type Day } from "@/lib/dates";

// The parts of /admin that react to clicks: the weekly grid, the bin next to
// each person, and "איפוס זמנים".

export type AdminPerson = Person & { isAdmin: boolean };

const DAY_LETTERS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];

// Minutes in a cell: "35", or "1:35" from an hour up.
const cellText = (minutes: number) =>
  minutes < 60 ? String(minutes) : `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

// How blue a cell is: from 12% for a minute to 45% for an hour and more, so
// the number on it stays easy to read.
const shade = (minutes: number) => `${Math.round(12 + 33 * Math.min(1, minutes / 60))}%`;

export function ActivityGrid({ people, minutes, demo, today }: {
  people: AdminPerson[];
  minutes: PersonDay[];
  demo: { day: Day; guests: number }[];
  today: Day;
}) {
  const [offset, setOffset] = useState(0); // 0 = this week, -1 = last week
  const start = weekStart(today, offset);
  const end = addDays(start, 6);
  // Admins' own use is not counted, so they have no row.
  const { days, rows } = activityWeek(people.filter((p) => !p.isAdmin), minutes, start);
  const guests = demo.filter((d) => d.day >= start && d.day <= end).reduce((sum, d) => sum + d.guests, 0);

  return (
    <div className="box">
      <div className="act-head">
        <h3>זמן באתר</h3>
        <span className="range"><bdi dir="ltr">{numericDay(start)} – {numericDay(end)}</bdi></span>
        <button className="btn" disabled={offset <= -(ACTIVITY_WEEKS - 1)} onClick={() => setOffset(offset - 1)}>הקודם</button>
        <button className="btn" disabled={offset === 0} onClick={() => setOffset(0)}>השבוע</button>
        <button className="btn" disabled={offset === 0} onClick={() => setOffset(offset + 1)}>הבא</button>
        <ResetActivityButton />
      </div>

      {rows.length ? (
        <table className="act-grid">
          <thead>
            <tr>
              <th scope="col">שם</th>
              {days.map((day, i) => (
                <th key={day} scope="col" className={day === today ? "today" : undefined}>
                  <b>{DAY_LETTERS[i]}</b>
                  <bdi dir="ltr">{numericDay(day).split("/")[0]}<span className="mon">/{numericDay(day).split("/")[1]}</span></bdi>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ person, minutes: perDay, total }) => (
              <tr key={person.id}>
                <th scope="row">
                  <div className="act-who">
                    <span>{person.name}<small>{total ? formatMinutes(total) : "לא נכנס/ה"}</small></span>
                    <DeleteUserButton person={person} />
                  </div>
                </th>
                {perDay.map((m, i) =>
                  m ? (
                    <td key={days[i]} title={formatMinutes(m)} style={{ "--a": shade(m) } as CSSProperties}>{cellText(m)}</td>
                  ) : (
                    <td key={days[i]} className="none">{days[i] > today ? "" : "·"}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="warn">אין עדיין משתמשים.</p>
      )}

      <p className="warn">
        המספרים הם דקות, ומשעה ומעלה שעות:דקות. דקה נספרת כשהאתר פתוח ועל המסך. הכניסות שלך לא נספרות.
      </p>
      <p className="warn">כניסות חדשות לדמו בשבוע הזה: <b>{guests}</b>. אורח מופיע בטבלה עד שהחשבון שלו נמחק, אחרי כ-7 ימים.</p>
    </div>
  );
}

export function DeleteUserButton({ person }: { person: AdminPerson }) {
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
          הקשר, התשובות והזמנים.
        </ConfirmDialog>
      )}
    </>
  );
}

function ResetActivityButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn danger" onClick={() => setOpen(true)}>איפוס זמנים</button>
      {open && (
        <ConfirmDialog title="לאפס את טבלת הזמנים?" yes="כן, לאפס" action={adminResetActivity} onClose={() => setOpen(false)}>
          <b>האיפוס לא ניתן לשחזור.</b> הדקות של כולם וספירת הכניסות לדמו יימחקו, בכל השבועות. החשבונות עצמם נשארים.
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
