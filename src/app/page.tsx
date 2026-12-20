import { Suspense } from "react";
import { SignInButton } from "@/components/auth-buttons";
import { Logo } from "@/components/logo";
import { Tracker } from "@/components/tracker";
import { loadTrackerData } from "@/lib/data";
import { todayInIsrael } from "@/lib/dates";
import { getSession } from "@/lib/session";

export default function Home() {
  return (
    <Suspense fallback={<p className="band warn">טוען…</p>}>
      <HomeContent />
    </Suspense>
  );
}

// Signed in: the tracker. Signed out: what it does and a sign-in button.
// Reads the session cookie, so it renders inside <Suspense> (Cache Components).
async function HomeContent() {
  const session = await getSession();

  if (session) {
    const data = await loadTrackerData(session.user.id);
    // "Today" comes from the server, in Israel time, so the server's render and
    // the browser's agree.
    return <Tracker data={data} today={todayInIsrael()} />;
  }

  return (
    <main className="band">
      <div className="wrap landing">
        <span className="badge" style={{ justifySelf: "start" }}><Logo className="logo sm" /> חיפוש עבודה</span>
        <h1>המשרות שלי, <span className="hl">במקום אחד</span></h1>
        <p>כל משרה שהגשתי, הסטטוס שלה ומי המגייס. כשמתקשרים, מקלידים שם או מספר ויודעים מיד על איזו משרה מדובר.</p>
        <ul>
          <li><b>דף שליפה לשיחה</b>גרסת הקו״ח ששלחתי, השכר שאמרתי ומה סוכם בשיחה הקודמת.</li>
          <li><b>תזכורות</b>ראיונות קרובים, הגשות בלי תשובה ויעד הגשות שבועי.</li>
          <li><b>עם Claude</b>מחקר על החברה, הכנה לשיחה וטיוטות מייל.</li>
        </ul>
        <div>
          <SignInButton />
        </div>
      </div>
    </main>
  );
}
