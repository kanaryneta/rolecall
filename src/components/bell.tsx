"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { deletePushSubscription, savePushSubscription, sendTestPush } from "@/app/actions";
import type { AttentionItem } from "@/lib/attention";
import { reminderKey, unseenCount } from "@/lib/reminders";
import { Icon } from "@/components/ui";

// 🔔 in the header (phone and computer, like semel-web): the system's
// messages, which are "מה דורש טיפול" (src/lib/attention.ts), with a count of
// the ones not seen yet on this device; and the switch for phone
// notifications (one each morning, src/app/api/cron/reminders/route.ts).

const SEEN_KEY = "seen-reminders";

function readSeen(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

export function Bell({ items, openJob }: { items: AttentionItem[]; openJob: (id: string) => void }) {
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // Read after the first render: the server can't know what this device saw.
  const [seen, setSeen] = useState<Set<string> | null>(null);
  // While the panel is open, what was new when it opened stays marked.
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the browser's storage once
    setSeen(readSeen());
  }, []);
  const unseen = seen ? unseenCount(items, seen) : 0;

  function opened() {
    const before = seen ?? readSeen();
    setFresh(new Set(items.map(reminderKey).filter((k) => !before.has(k))));
    // Only today's messages are kept: the list never grows.
    const now = new Set(items.map(reminderKey));
    setSeen(now);
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify([...now]));
    } catch {}
  }

  const label = unseen ? `התראות, ${unseen} חדשות` : "התראות";
  return (
    <>
      <button ref={button} className="a11y-btn bell-btn" popoverTarget="bell-pop" aria-label={label} title="התראות">
        <Icon name="bell" />
        {unseen > 0 && <span className="bell-n" aria-hidden="true">{unseen > 9 ? "9+" : unseen}</span>}
      </button>
      <div
        ref={panel}
        id="bell-pop"
        className="a11y-pop bell-pop"
        popover="auto"
        role="group"
        aria-label="התראות"
        // Right under the button, inside the screen on a narrow phone too.
        onBeforeToggle={(e) => {
          const rect = button.current?.getBoundingClientRect();
          if (e.newState !== "open" || !rect) return;
          const width = Math.min(360, window.innerWidth - 16);
          e.currentTarget.style.top = `${rect.bottom + 8}px`;
          e.currentTarget.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`;
        }}
        onToggle={(e) => {
          const isOpen = e.newState === "open";
          setOpen(isOpen);
          if (isOpen) opened();
        }}
      >
        <h2>התראות</h2>
        {items.length === 0 ? (
          <p className="warn">אין כרגע משהו שמחכה לך.</p>
        ) : (
          <ul className="bell-list">
            {items.map((item) => {
              const key = reminderKey(item);
              return (
                <li key={key}>
                  <button
                    className={`bell-item${item.urgent ? " urgent" : ""}${fresh.has(key) ? " new" : ""}`}
                    onClick={() => {
                      panel.current?.hidePopover();
                      openJob(item.job.id);
                    }}
                  >
                    <i className="dot" aria-hidden="true" />
                    <span>
                      <b>{item.job.company}</b> · {item.task}
                      <small>{item.when}</small>
                    </span>
                    {fresh.has(key) && <span className="sr-only">חדש</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {/* Mounted when the panel opens: no service worker for whoever never looks. */}
        {open && <PushSwitch />}
      </div>
    </>
  );
}

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

// The browser wants the VAPID public key as bytes, not as the base64url text.
function keyToBytes(base64url: string) {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

type PushState =
  | "loading"
  | "unsupported" // old browser, or keys not set up on the server
  | "ios-install" // iPhone in Safari: must be added to the Home Screen first
  | "denied" // notifications blocked for this site
  | "off"
  | "on";

// "התראות לטלפון" for THIS device (each phone or computer subscribes on its
// own). From student-web's PushSettings.
function PushSwitch() {
  const [state, setState] = useState<PushState>("loading");
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    async function init() {
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const installed = window.matchMedia("(display-mode: standalone)").matches;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !VAPID_PUBLIC_KEY) {
        // On iPhone, Safari only offers notifications to an app on the Home Screen.
        setState(isIOS && !installed ? "ios-install" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        setState("denied");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      const existing = await registration.pushManager.getSubscription();
      if (existing) {
        // Saved again: keeps it linked to whoever is signed in now.
        await savePushSubscription(existing.toJSON());
        setSubscription(existing);
      }
      setState(existing ? "on" : "off");
    }
    init().catch(() => setState("unsupported"));
  }, []);

  function turnOn() {
    setNotice("");
    startTransition(async () => {
      try {
        // Must run from a tap: browsers (and iPhone always) refuse to ask otherwise.
        const registration = await navigator.serviceWorker.ready;
        const created = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyToBytes(VAPID_PUBLIC_KEY!),
        });
        const { ok } = await savePushSubscription(created.toJSON());
        if (!ok) throw new Error("not saved");
        setSubscription(created);
        setState("on");
      } catch {
        setState(Notification.permission === "denied" ? "denied" : "off");
        if (Notification.permission !== "denied") setNotice("לא הצלחנו להפעיל התראות. אפשר לנסות שוב.");
      }
    });
  }

  function turnOff() {
    setNotice("");
    startTransition(async () => {
      if (subscription) {
        await deletePushSubscription(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setSubscription(null);
      setState("off");
    });
  }

  function test() {
    setNotice("");
    startTransition(async () => {
      const { sent } = await sendTestPush();
      setNotice(sent > 0 ? "נשלחה התראת בדיקה. היא תופיע בעוד כמה שניות." : "ההתראה לא נשלחה. אפשר לכבות ולהפעיל מחדש.");
    });
  }

  const hint = {
    loading: "בודקים…",
    unsupported: "בדפדפן הזה אין התראות, או שהן עוד לא הוגדרו באתר.",
    "ios-install": "באייפון ההתראות עובדות רק מהאפליקציה: בספארי, שיתוף ← \"הוספה למסך הבית\", ולפתוח משם.",
    denied: "ההתראות חסומות לאתר בהגדרות הדפדפן או הטלפון.",
    off: "כל בוקר, התראה עם מה שיש לך היום.",
    on: "פעילות במכשיר הזה ✓ כל בוקר, התראה עם מה שיש לך היום.",
  }[state];
  const canSwitch = state === "on" || state === "off";

  return (
    <div className="push-row">
      <div className="push-line">
        <span className="push-txt">
          <b>התראות לטלפון</b>
          <span>{hint}</span>
        </span>
        <button
          className="switch"
          role="switch"
          aria-checked={state === "on"}
          aria-label="התראות לטלפון"
          disabled={!canSwitch || pending}
          aria-busy={pending}
          onClick={state === "on" ? turnOff : turnOn}
        >
          <i />
        </button>
      </div>
      {state === "on" && (
        <button className="link" disabled={pending} onClick={test}>שליחת התראת בדיקה</button>
      )}
      {notice && <p className="warn" role="status">{notice}</p>}
    </div>
  );
}
