import type { JobStatus } from "@/generated/prisma/enums";

export type StatusIconName = "bookmark" | "send" | "phone" | "users" | "pen" | "star" | "x" | "minus";

// The pipeline, in order, with the Hebrew label, the sign and its color.
// Cool colors only (Neta's choice, 21.12.2026): red and yellow say how soon
// the next step is (`urgency` in dates.ts), so no status wears them.
export const STATUSES: { value: JobStatus; label: string; icon: StatusIconName; color: string }[] = [
  { value: "WISH", label: "רוצה להגיש", icon: "bookmark", color: "light-dark(#64748b, #94a3b8)" },
  { value: "APPLIED", label: "הוגש", icon: "send", color: "light-dark(#475569, #a9b8cc)" },
  { value: "SCREEN", label: "שיחת סינון", icon: "phone", color: "light-dark(#0e7490, #67d3e8)" },
  { value: "INTERVIEW", label: "ראיונות", icon: "users", color: "light-dark(#1d4ed8, #8fb4ff)" },
  { value: "TASK", label: "מטלת בית", icon: "pen", color: "light-dark(#7c3aed, #c4a7ff)" },
  { value: "OFFER", label: "הצעה", icon: "star", color: "light-dark(#047857, #5fe0b0)" },
  { value: "REJECTED", label: "נדחה", icon: "x", color: "light-dark(#64748b, #94a3b8)" },
  { value: "WITHDRAWN", label: "ויתרתי", icon: "minus", color: "light-dark(#64748b, #94a3b8)" },
];

export const STATUS_VALUES = STATUSES.map((s) => s.value) as [JobStatus, ...JobStatus[]];

export function statusInfo(status: JobStatus) {
  return STATUSES.find((s) => s.value === status) ?? STATUSES[1];
}

// The process is over: no reminders, not in the calendar.
export const CLOSED: JobStatus[] = ["REJECTED", "WITHDRAWN"];
// They answered and the process moved on (counts as "a positive answer").
export const ADVANCED: JobStatus[] = ["SCREEN", "INTERVIEW", "TASK", "OFFER"];

export const isClosed = (status: JobStatus) => CLOSED.includes(status);
