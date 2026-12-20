"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { JobStatus } from "@/generated/prisma/enums";
import { statusInfo } from "@/lib/statuses";

// Small building blocks shared by the screens.

const paths = {
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  sparkle: <path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z" />,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />,
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export function StatusPill({ status }: { status: JobStatus }) {
  const s = statusInfo(status);
  return (
    <span className="pill" style={{ "--c": s.color } as CSSProperties}>
      {s.label}
    </span>
  );
}

// A modal <dialog>: open while it is rendered, Esc or the backdrop's close
// event calls onClose.
export function Modal({ onClose, small, children }: { onClose: () => void; small?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog ref={ref} className={`dlg${small ? " sm" : ""}`} onClose={onClose}>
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
