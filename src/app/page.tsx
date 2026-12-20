import { Suspense } from "react";
import { SignInPage } from "@/components/auth-forms";
import { Tracker } from "@/components/tracker";
import { loadAccount, loadTrackerData } from "@/lib/data";
import { todayInIsrael } from "@/lib/dates";
import { getSession } from "@/lib/session";

export default function Home() {
  return (
    <Suspense fallback={<p className="band warn">טוען…</p>}>
      <HomeContent />
    </Suspense>
  );
}

// Signed in: the tracker. Signed out: the sign-in page (src/components/auth-forms.tsx).
// Reads the session cookie, so it renders inside <Suspense> (Cache Components).
async function HomeContent() {
  const session = await getSession();

  if (session) {
    const [data, account] = await Promise.all([loadTrackerData(session.user.id), loadAccount(session.user.id)]);
    // "Today" comes from the server, in Israel time, so the server's render and
    // the browser's agree.
    return <Tracker data={data} account={account} today={todayInIsrael()} />;
  }

  return <SignInPage />;
}
