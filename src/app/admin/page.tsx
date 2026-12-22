import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActivityCalendar, DeleteUserButton } from "@/components/admin-activity";
import { Loading } from "@/components/loading";
import { Logo } from "@/components/logo";
import { isAdmin } from "@/lib/admin";
import { loadAdminData } from "@/lib/data";
import { addDays, relativeDay, shortDay, todayInIsrael } from "@/lib/dates";
import { getSession } from "@/lib/session";

// /admin, for admins only (ADMIN_EMAILS, src/lib/admin.ts): who signed up, and
// how many people came each day and for how long, without who. Anyone else gets "not found", as
// if the page didn't exist. Account details only, never anyone's jobs.
export default function AdminPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AdminContent />
    </Suspense>
  );
}

async function AdminContent() {
  const session = await getSession();
  if (!session || !isAdmin(session.user.email)) notFound();

  const today = todayInIsrael();
  const { users, days } = await loadAdminData(today);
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

          <ActivityCalendar days={days} today={today} />

          <div className="box">
            <h3>טבלת משתמשים</h3>
            <div className="table-scroll">
              <table className="admin-table">
                <thead>
                  <tr><th>שם</th><th>שם משתמש</th><th>מייל</th><th>כניסה עם</th><th>נרשם/ה</th><th><span className="sr-only">מחיקה</span></th></tr>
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
                      <td><DeleteUserButton person={u} /></td>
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
