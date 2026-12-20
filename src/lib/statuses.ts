import type { JobStatus } from "@/generated/prisma/enums";

// The pipeline, in order, with the Hebrew label and the color on screen.
export const STATUSES: { value: JobStatus; label: string; color: string }[] = [
  { value: "WISH", label: "רוצה להגיש", color: "#7c8aa0" },
  { value: "APPLIED", label: "הוגש", color: "#2f6fdb" },
  { value: "SCREEN", label: "שיחת סינון", color: "#c27c0e" },
  { value: "INTERVIEW", label: "ראיונות", color: "#5b5bd6" },
  { value: "TASK", label: "מטלת בית", color: "#9152d0" },
  { value: "OFFER", label: "הצעה", color: "#0e9f6e" },
  { value: "REJECTED", label: "נדחה", color: "#5b6578" },
  { value: "WITHDRAWN", label: "ויתרתי", color: "#a3adbb" },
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
