"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Pages say "היום", "מחר", "בעוד 3 ימים" as of when the server rendered them.
// On the phone the app (on the Home Screen) stays open for days and
// comes back showing yesterday, and without the changes made on the computer.
// So the page asks the server again when it comes back into view after
// half a minute (opening it during a call shows what was added on the computer),
// and when the day changes while it is open.
const STALE_AFTER_MS = 30_000;

export function RefreshWhenStale() {
  const router = useRouter();
  useEffect(() => {
    let fetchedAt = Date.now();
    let day = new Date().toDateString(); // the device's day (in Israel, like the app)
    const refresh = () => {
      // Not under a practice interview or the practice cards: a refresh can load the whole page again
      // (a new version of the site) and lose it. It refreshes when it closes.
      if (document.querySelector("#interview, #practice")) return;
      fetchedAt = Date.now();
      day = new Date().toDateString();
      router.refresh();
    };
    const onShow = () => {
      if (document.visibilityState !== "visible") return;
      if (new Date().toDateString() !== day || Date.now() - fetchedAt > STALE_AFTER_MS) refresh();
    };
    // A page left on screen past midnight.
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && new Date().toDateString() !== day) refresh();
    }, 60_000);
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("pageshow", onShow); // back from Safari's page cache
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("pageshow", onShow);
    };
  }, [router]);
  return null;
}
