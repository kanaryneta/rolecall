import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { averageMinutes, formatMinutes } from "@/lib/activity";
import { isAdmin } from "@/lib/admin";
import { ADMIN_DAYS, loadAdminData } from "@/lib/data";
import { addDays, relativeDay, shortDay, todayInIsrael } from "@/lib/dates";
import { getSession } from "@/lib/session";

// /admin, for Neta only (ADMIN_EMAILS, src/lib/admin.ts): who signed up, and
// how the site is used, as numbers per day. Anyone else gets "not found", as
// if the page didn't exist. Account details only, never anyone's jobs.
export default function AdminPage() {
  return (
    <Suspense fallback={<p className="band warn">טוען…</p>}>
      <AdminContent />
    </Suspense>
  );
}

async function AdminContent() {
  const session = await getSession();
  if (!session || !isAdmin(session.user.email)) notFound();

  const today = todayInIsrael();
  const { users, activity } = await loadAdminData(today);
  const newThisWeek = users.filter((u) => u.signedUp >= addDays(today, -6)).length;

  return (
    <>
      <header className="band top">
        <div className="wrap">
          <h1><Logo /> RoleCall · ניהול</h1>
          <div className="acts">
            <Link className="btn" href="/">חזרה לאתר</Link>
          </div>
        </div>
      </header>

      <main className="band admin">
        <div className="wrap">
          <div className="box">
            <h3>משתמשים</h3>
            <div className="kpis">
              <div><b className="big">{users.length}</b><span>רשומים</span></div>
              <div><b className="big">{newThisWeek}</b><span>חדשים השבוע</span></div>
            </div>
          </div>

          <div className="box">
            <h3>שימוש ב-{ADMIN_DAYS} הימים האחרונים</h3>
            <div className="kpis">
              <div><b className="big">{activity.guests}</b><span>כניסות לדמו (כאורח)</span></div>
              <div><b className="big">{activity.activeDays}</b><span>ימים עם כניסות</span></div>
              <div><b className="big">{activity.visits}</b><span>כניסות (אדם ביום)</span></div>
              <div><b className="big">{formatMinutes(activity.minutes)}</b><span>זמן באתר, הכול יחד</span></div>
              <div><b className="big">{formatMinutes(activity.averageMinutes)}</b><span>בממוצע לכניסה</span></div>
            </div>
            <p className="warn">
              מספרים כלליים בלבד: לא נשמר מי נכנס ומתי. דקה נספרת כשהאתר פתוח ועל המסך. הכניסות שלך לא נספרות.
              &quot;דמו&quot; הוא כמה נכנסו כאורח באותו יום; הם נספרים גם ב&quot;אנשים&quot; ובזמן באתר.
            </p>
            <div className="table-scroll">
              <table className="admin-table">
                <thead>
                  <tr><th>יום</th><th>אנשים</th><th>דמו</th><th>זמן באתר</th><th>ממוצע</th></tr>
                </thead>
                <tbody>
                  {activity.days.map((d) => (
                    <tr key={d.day} className={d.users || d.guests ? undefined : "idle"}>
                      <td>{shortDay(d.day)}</td>
                      <td>{d.users}</td>
                      <td>{d.guests || "-"}</td>
                      <td>{d.minutes ? formatMinutes(d.minutes) : "-"}</td>
                      <td>{d.users ? formatMinutes(averageMinutes(d.minutes, d.users)) : "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="box">
            <h3>טבלת משתמשים</h3>
            <div className="table-scroll">
              <table className="admin-table">
                <thead>
                  <tr><th>שם</th><th>שם משתמש</th><th>מייל</th><th>כניסה עם</th><th>נרשם/ה</th></tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>{u.name}</td>
                      <td dir="ltr">{u.username || "-"}</td>
                      <td dir="ltr">
                        {u.email}
                        {!u.emailVerified && <span className="warn"> (לא אומת)</span>}
                      </td>
                      <td>{[u.password && "סיסמה", u.google && "Google"].filter(Boolean).join(", ") || "-"}</td>
                      <td>{shortDay(u.signedUp)} <span className="warn">({relativeDay(u.signedUp, today)})</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
