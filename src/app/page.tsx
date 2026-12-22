import { cookies } from "next/headers";
import { Suspense } from "react";
import { SignInPage } from "@/components/auth-forms";
import { ChoicesProvider } from "@/components/choices";
import { Loading } from "@/components/loading";
import { Tracker } from "@/components/tracker";
import { CHOICES_COOKIE, parseChoices } from "@/lib/choices";
import { loadAccount, loadTrackerData } from "@/lib/data";
import { todayInIsrael } from "@/lib/dates";
import { greetingKind } from "@/lib/greeting";
import { getSession } from "@/lib/session";

export default function Home() {
  return (
    <Suspense fallback={<Loading />}>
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
    // A new session is a new sign-in: the assistant says hello once for it.
    const greet = {
      sessionId: session.session.id,
      kind: greetingKind(new Date(session.session.createdAt), new Date(session.user.createdAt)),
    };
    // key: another user signed in from another tab starts with nothing of the
    // previous one's on the screen (the assistant's chat, an open form).
    return (
      <ChoicesProvider initial={parseChoices((await cookies()).get(CHOICES_COOKIE)?.value)}>
        <Tracker key={account.id} data={data} account={account} greet={greet} today={todayInIsrael()} />
      </ChoicesProvider>
    );
  }

  return <SignInPage />;
}
