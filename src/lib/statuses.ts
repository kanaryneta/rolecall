import type { JobStatus } from "@/generated/prisma/enums";

// The pipeline, in order, with the Hebrew label and the color on screen.
export const STATUSES: { value: JobStatus; label: string; color: string }[] = [
  { value: "WISH", label: "רוצה להגיש", color: "#8a96a0" },
  { value: "APPLIED", label: "הוגש", color: "#3d6a9e" },
  { value: "SCREEN", label: "שיחת סינון", color: "#c08400" },
  { value: "INTERVIEW", label: "ראיונות", color: "#0f766e" },
  { value: "TASK", label: "מטלת בית", color: "#8a5cc2" },
  { value: "OFFER", label: "הצעה", color: "#2f8f3e" },
  { value: "REJECTED", label: "נדחה", color: "#5b6168" },
  { value: "WITHDRAWN", label: "ויתרתי", color: "#a7aeb4" },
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
