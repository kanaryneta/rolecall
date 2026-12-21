"use client";

import { useEffect } from "react";

// The number on the app's icon on the Home Screen (like WhatsApp's): how
// many things need attention now, the same count as beside "השבוע". iPhone
// shows it for an app added to the Home Screen that may send notifications
// (🔔 > "התראות לטלפון"); elsewhere the browser ignores it. The morning
// notification sets it too, before the app is opened (public/sw.js).
export function AppBadge({ count }: { count: number }) {
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (!nav.setAppBadge || !nav.clearAppBadge) return;
    (count > 0 ? nav.setAppBadge(count) : nav.clearAppBadge()).catch(() => {}); // no permission: no number
  }, [count]);
  return null;
}
