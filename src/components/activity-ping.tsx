"use client";

import { useEffect } from "react";
import { PING_EVERY_MS } from "@/lib/activity";

// Says "still here" to the server (/api/activity) when the site opens, when it
// comes back on screen, and once a minute while it is on screen. A hidden tab
// or a phone in the pocket sends nothing, so it doesn't count. Sends nothing
// about the device or the place: an empty request.
export function ActivityPing() {
  useEffect(() => {
    const ping = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/activity", { method: "POST", keepalive: true }).catch(() => {});
    };
    ping();
    const timer = setInterval(ping, PING_EVERY_MS);
    document.addEventListener("visibilitychange", ping);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ping);
    };
  }, []);
  return null;
}
