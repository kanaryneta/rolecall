import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";

// The current session, or null. React's cache() makes it one lookup per
// request: the navigation bar, the page and a Server Action all ask for it,
// and each lookup used to be a trip to the database in the US.
export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

// Returns the logged-in user, or sends the visitor back to the home page (the sign-in screen).
// Call it at the top of every page and Server Action that needs a user.
export async function requireUser() {
  const session = await getSession();

  if (!session) {
    redirect("/");
  }

  return session.user;
}
