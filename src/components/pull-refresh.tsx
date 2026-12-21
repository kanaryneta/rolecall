"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

// Pull down to refresh, in the app on the Home Screen (in Safari and Chrome
// the browser does it itself). From the top of the page, a pull of PULL_AT
// pixels asks the server again, like RefreshWhenStale does when the app
// comes back into view: what was changed on the computer shows up.
const PULL_AT = 70; // the circle's distance that refreshes
const MAX = 100;

const isApp = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

// Something on top of the page (a dialog, a panel, the assistant): the pull is theirs.
function somethingOpen() {
  try {
    return !!document.querySelector("dialog[open], :popover-open") || document.documentElement.classList.contains("asst-open");
  } catch {
    return false;
  }
}

export function PullToRefresh() {
  const router = useRouter();
  const [pull, setPull] = useState(0);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let startY: number | null = null;
    let distance = 0;
    const start = (e: TouchEvent) => {
      // Checked on each touch, not once: cheap, and the app can be installed meanwhile.
      startY = e.touches.length === 1 && window.scrollY <= 0 && isApp() && !somethingOpen() ? e.touches[0].clientY : null;
      distance = 0;
    };
    const move = (e: TouchEvent) => {
      if (startY === null) return;
      if (window.scrollY > 0) {
        startY = null;
        setPull(0);
        return;
      }
      distance = Math.min(MAX, Math.max(0, (e.touches[0].clientY - startY) * 0.5)); // resists, like iOS
      setPull(distance);
    };
    const end = () => {
      if (startY === null) return;
      startY = null;
      if (distance >= PULL_AT) startTransition(() => router.refresh());
      distance = 0;
      setPull(0);
    };
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", end);
    window.addEventListener("touchcancel", end);
    return () => {
      window.removeEventListener("touchstart", start);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", end);
      window.removeEventListener("touchcancel", end);
    };
  }, [router]);

  if (!pull && !pending) return null;
  const ready = pull >= PULL_AT;
  return (
    <div
      className={`ptr${pending ? " busy" : ""}${ready ? " ready" : ""}`}
      style={{ translate: `-50% ${pending ? PULL_AT : pull}px`, opacity: pending ? 1 : Math.min(1, pull / PULL_AT) }}
      role="status"
      aria-label={pending ? "מרענן" : ready ? "לשחרר כדי לרענן" : "למשוך כדי לרענן"}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {pending ? <path d="M21 12a9 9 0 1 1-3-6.7" /> : <path d="M12 5v14m-6-6 6 6 6-6" />}
      </svg>
    </div>
  );
}
