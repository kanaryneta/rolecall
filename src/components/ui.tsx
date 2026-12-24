"use client";

import { useEffect, useEffectEvent, useRef, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import type { JobStatus } from "@/generated/prisma/enums";
import { sheetSwipe } from "@/lib/sheet-swipe";
import { statusInfo } from "@/lib/statuses";

// Small building blocks shared by the screens.

const paths = {
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  sparkle: <path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z" />,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />,
  briefcase: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  file: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>,
  chat: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z" />,
  star: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />,
  pen: <><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z" /><path d="m14.5 5.5 3 3" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /><path d="M4 4l16 16" /></>,
  upload: <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />,
  trash: <><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></>,
  chevron: <path d="m6 9 6 6 6-6" />,
  copy: <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" /></>,
  check: <path d="m5 12 5 5 9-10" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  sort: <path d="M8 5v14M4.5 15.5 8 19l3.5-3.5M16 19V5M12.5 8.5 16 5l3.5 3.5" />,
  wave: <path d="M5 13.5c2-3.5 4.5-3.5 7-1.5s5 2 7-1.5" />,
  undo: <path d="M15 7l4 4-4 4M19 11H10a5 5 0 0 0 0 10h2" />,
  minus: <path d="M6 12h12" />,
  send: <path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" />,
  bookmark: <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z" />,
  more: <><circle cx="5" cy="12" r="1.6" fill="currentColor" /><circle cx="12" cy="12" r="1.6" fill="currentColor" /><circle cx="19" cy="12" r="1.6" fill="currentColor" /></>,
  bell: <><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" /><path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></>,
  grid: <><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>,
  rows: <><rect x="4" y="4" width="16" height="6" rx="1.5" /><rect x="4" y="14" width="16" height="6" rx="1.5" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" /></>,
  download: <path d="M12 4v12M7 11l5 5 5-5M4 20h16" />,
  sliders: <><path d="M4 8h8M18 8h2M4 16h2M12 16h8" /><circle cx="15" cy="8" r="2.5" /><circle cx="9" cy="16" r="2.5" /></>,
  signOut: <path d="M14 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h8M10 12h11M17.5 8.5 21 12l-3.5 3.5" />,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></>,
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

// WhatsApp's own sign, white on its green circle: recognized without reading.
export function WhatsAppIcon() {
  return (
    <span className="wa" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
      </svg>
    </span>
  );
}

export function StatusPill({ status }: { status: JobStatus }) {
  const s = statusInfo(status);
  return (
    <span className="pill st" style={{ "--c": s.color } as CSSProperties}>
      <Icon name={s.icon} /> {s.label}
    </span>
  );
}

// A modal <dialog>: open while it is rendered, Esc or the backdrop's close
// event calls onClose.
// small: narrower. confirm: a short question, a card in the middle of the
// screen also on a phone. Other dialogs come up from the bottom there, almost
// as high as the screen, and a swipe down closes them.
// sheet: on a phone only as high as its content, and a tap outside closes it
// (on a computer too).
// mayClose: asked before Esc, a swipe or a tap outside closes (unsaved changes).
export function Modal({ onClose, small, confirm, sheet, mayClose = () => true, children }: {
  onClose: () => void;
  small?: boolean;
  confirm?: boolean;
  sheet?: boolean;
  mayClose?: () => boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    // showModal() puts the cursor in the first field, which opens a phone's
    // keyboard. Never do that: the window itself gets the
    // focus, and the keyboard waits for a tap on a field.
    dialog.inert = true;
    dialog.showModal();
    dialog.inert = false;
    dialog.focus();
  }, []);
  const askToClose = useEffectEvent(() => mayClose());
  useEffect(() => {
    if (confirm || !ref.current) return;
    return sheetSwipe(ref.current, () => askToClose());
  }, [confirm]);
  // An iPhone's keyboard covers the page without making it shorter: tell the
  // sheet how much is covered (--kb) and how much is left (--vvh).
  useEffect(() => {
    const dialog = ref.current;
    const vv = window.visualViewport;
    if (!sheet || !dialog || !vv) return;
    const fit = () => {
      dialog.style.setProperty("--kb", `${Math.max(0, Math.round(window.innerHeight - vv.offsetTop - vv.height))}px`);
      dialog.style.setProperty("--vvh", `${Math.round(vv.height)}px`);
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
    };
  }, [sheet]);
  // A press that starts and ends on the dark part around the window (and not
  // one that starts on a text being selected).
  const pressedOutside = useRef(false);
  const isOutside = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target !== ref.current) return false;
    const box = ref.current.getBoundingClientRect();
    return e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
  };
  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      className={`dlg${small ? " sm" : ""}${confirm ? " confirm" : ""}${sheet ? " sheet" : ""}`}
      onClose={onClose}
      onCancel={(e) => {
        if (e.target === ref.current && !mayClose()) e.preventDefault();
      }}
      onPointerDown={(e) => { pressedOutside.current = isOutside(e); }}
      onClick={(e) => {
        if (sheet && pressedOutside.current && isOutside(e) && mayClose()) ref.current?.close();
      }}
    >
      {!confirm && <span className="grabber" aria-hidden="true" />}
      {children}
    </dialog>
  );
}

export function Field({
  label,
  error,
  wide,
  children,
}: {
  label: string;
  error?: string[];
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <label className={`label${wide ? " w" : ""}`}>
      {label}
      {children}
      {error?.length ? <span className="err">{error[0]}</span> : null}
    </label>
  );
}

// Only real web links become links.
export const isWebLink = (url: string) => /^https?:\/\/\S+$/.test(url);
