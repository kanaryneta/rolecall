"use client";

import { authClient } from "@/lib/auth-client";
import { Icon } from "@/components/ui";

// A full page load clears every page Next.js kept in memory, so the next
// person on this device can't see the old data.
export function SignOutButton({ icon = false }: { icon?: boolean }) {
  return (
    <button
      className="btn gh"
      onClick={async () => {
        await authClient.signOut();
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload is intended on logout
        window.location.href = "/";
      }}
    >
      {icon && <Icon name="signOut" />}
      התנתקות
    </button>
  );
}
