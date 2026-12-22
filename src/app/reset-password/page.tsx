import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth-forms";
import { Loading } from "@/components/loading";

// The link in the "איפוס סיסמה" email goes through Better Auth, which sends the
// browser here with ?token=… (or ?error=INVALID_TOKEN if the link is old).
export default function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  return (
    <Suspense fallback={<Loading />}>
      <ResetContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ResetContent({ searchParams }: Pick<PageProps<"/reset-password">, "searchParams">) {
  const { token, error } = await searchParams;
  return <ResetPasswordForm token={typeof token === "string" ? token : ""} invalid={Boolean(error)} />;
}
