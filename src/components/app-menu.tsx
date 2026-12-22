"use client";

import { useEffect, useRef, useState } from "react";
import { BAR_COLOR, DISPLAY_KEY, parseDisplay, TEXT_SIZES, THEMES, type Display } from "@/lib/display";
import type { AccountView } from "@/lib/types";
import { SignOutButton } from "@/components/auth-buttons";
import { Slide } from "@/components/slide";

// The phone's menu (like semel-web): ☰ at the top opens a panel from the side
// with the account's buttons, feedback, deleting the account and signing
// out. On a computer those buttons stay in the header and ☰ is hidden.
// Accessibility is its own round button in the header (A11yButton), on both.

function apply(d: Display) {
  const root = document.documentElement;
  if (d.fs === 1) root.style.removeProperty("--fs");
  else root.style.setProperty("--fs", String(d.fs));
  if (d.theme === "auto") delete root.dataset.theme;
  else root.dataset.theme = d.theme;
  // The phone's status bar follows the chosen display, not only the device's.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.dataset.media ??= meta.media;
    meta.dataset.content ??= meta.content;
    if (d.theme === "auto") {
      meta.media = meta.dataset.media;
      meta.content = meta.dataset.content;
    } else {
      meta.removeAttribute("media");
      meta.content = BAR_COLOR[d.theme];
    }
  }
}

function readDisplay(): Display {
  try {
    return parseDisplay(localStorage.getItem(DISPLAY_KEY));
  } catch {
    return parseDisplay(null);
  }
}

// Text size and light / dark display, saved on this device.
export function A11yControls() {
  const [display, setDisplay] = useState(readDisplay);
  function change(next: Partial<Display>) {
    const d = { ...display, ...next };
    setDisplay(d);
    apply(d);
    try {
      localStorage.setItem(DISPLAY_KEY, JSON.stringify(d));
    } catch {
      // Private browsing that blocks storage: the change holds until reload.
    }
  }
  return (
    <>
      <div className="a11y-row">
        <span id="fs-label">גודל הטקסט</span>
        <Slide as="span" className="seg" role="group" aria-labelledby="fs-label">
          {TEXT_SIZES.map((t) => (
            <button key={t.fs} aria-pressed={display.fs === t.fs} aria-label={t.name} onClick={() => change({ fs: t.fs })}>
              {t.label}
            </button>
          ))}
        </Slide>
      </div>
      <div className="a11y-row">
        <span id="theme-label">תצוגה</span>
        <Slide as="span" className="seg" role="group" aria-labelledby="theme-label">
          {THEMES.map((t) => (
            <button key={t.theme} aria-pressed={display.theme === t.theme} onClick={() => change({ theme: t.theme })}>
              {t.label}
            </button>
          ))}
        </Slide>
      </div>
    </>
  );
}

const Burger = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export function AppMenu({
  account,
  onBackup,
  onAccount,
  onFeedback,
  onDelete,
}: {
  account: AccountView;
  onBackup: () => void;
  onAccount: () => void;
  onFeedback: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);

  // A setting chosen earlier also sets the status bar's color.
  useEffect(() => apply(readDisplay()), []);

  useEffect(() => {
    const dialog = ref.current;
    if (open && dialog && !dialog.open) dialog.showModal();
  }, [open]);

  const close = () => ref.current?.close();
  // A button in the menu closes it first, then opens its own window.
  function pick(action: () => void) {
    close();
    action();
  }
  const who = account.isGuest ? "אורח/ת" : account.name || account.username || account.email;
  const sub = account.isGuest ? "חשבון דמו" : account.name ? account.email || account.username : "";

  return (
    <>
      <button className="menu-btn" aria-haspopup="dialog" aria-expanded={open} aria-label="תפריט" onClick={() => setOpen(true)}>
        <Burger />
      </button>
      {open && (
        <dialog
          ref={ref}
          className="drawer"
          aria-label="תפריט"
          onClose={() => setOpen(false)}
          onClick={(e) => {
            if (e.target === ref.current) close();
          }}
        >
          <div className="drawer-in">
            <div className="drawer-head">
              <div className="who">
                <b>{who}</b>
                {sub && <span dir="auto">{sub}</span>}
              </div>
              <button className="btn sm gh" onClick={close} aria-label="סגירה">✕</button>
            </div>
            <div className="menu-sec">
              <button className="btn" onClick={() => pick(onBackup)}>ייצוא לאקסל</button>
              {!account.isGuest && <button className="btn" onClick={() => pick(onAccount)}>החשבון שלי</button>}
              {account.isAdmin && <a className="btn" href="/admin">ניהול</a>}
            </div>
            <div className="menu-sec">
              <button className="btn" onClick={() => pick(onFeedback)}>מצאתם תקלה? כתבו לי</button>
              {/* Not for a guest: a guest account is deleted on its own. */}
              {!account.isGuest && (
                <button className="btn danger" onClick={() => pick(onDelete)}>מחיקת חשבון</button>
              )}
            </div>
            <div className="menu-out">
              <SignOutButton />
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}

// The universal accessibility figure.
const A11yIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor">
    <circle cx="12" cy="12" r="10.5" strokeWidth="1.6" />
    <circle cx="12" cy="7.3" r="1.6" fill="currentColor" stroke="none" />
    <path d="M7 10h10M12 10v4.2M12 14.2l-2.2 4.3M12 14.2l2.2 4.3" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// A round button in the header (phone and computer) opening the settings in a
// small panel under it (the browser's popover: Esc or a click outside closes it).
export function A11yButton() {
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={button} className="a11y-btn" popoverTarget="a11y-pop" aria-label="נגישות" title="נגישות">
        <A11yIcon />
      </button>
      <div
        id="a11y-pop"
        className="a11y-pop"
        popover="auto"
        role="group"
        aria-label="נגישות"
        // Right under the button, its left edges lined up.
        onBeforeToggle={(e) => {
          const rect = button.current?.getBoundingClientRect();
          if (e.newState !== "open" || !rect) return;
          // Inside the screen on a narrow phone too.
          const width = Math.min(300, window.innerWidth - 16);
          e.currentTarget.style.top = `${rect.bottom + 8}px`;
          e.currentTarget.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`;
        }}
      >
        <h2>נגישות</h2>
        <A11yControls />
      </div>
    </>
  );
}
