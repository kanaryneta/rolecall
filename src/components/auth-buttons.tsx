"use client";

import { authClient } from "@/lib/auth-client";

export function SignInButton() {
  return (
    <button className="btn pri" onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/" })}>
      התחברות עם Google
    </button>
  );
}

// A full page load clears every page Next.js kept in memory, so the next
// person on this device can't see the old data.
export function SignOutButton() {
  return (
    <button
      className="btn gh"
      onClick={async () => {
        await authClient.signOut();
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload is intended on logout
        window.location.href = "/";
      }}
    >
      התנתקות
    </button>
  );
}
