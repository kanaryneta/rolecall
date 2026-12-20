import type { JobStatus } from "@/generated/prisma/enums";

// The pipeline, in order, with the Hebrew label and the color on screen.
export const STATUSES: { value: JobStatus; label: string; color: string }[] = [
  { value: "WISH", label: "רוצה להגיש", color: "#7c8b96" },
  { value: "APPLIED", label: "הוגש", color: "#2e6f8e" },
  { value: "SCREEN", label: "שיחת סינון", color: "#c08400" },
  { value: "INTERVIEW", label: "ראיונות", color: "#e3120b" },
  { value: "TASK", label: "מטלת בית", color: "#8a4fbf" },
  { value: "OFFER", label: "הצעה", color: "#1f8a4c" },
  { value: "REJECTED", label: "נדחה", color: "#4a4f55" },
  { value: "WITHDRAWN", label: "ויתרתי", color: "#a0a7ad" },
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
