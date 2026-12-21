import type { JobStatus } from "@/generated/prisma/enums";

// The pipeline, in order, with the Hebrew label and the color on screen.
// Cool pastels (Neta's choice, 21.12.2026): text on them is dark, see `.pill.st` and `.pipe`.
export const STATUSES: { value: JobStatus; label: string; color: string }[] = [
  { value: "WISH", label: "רוצה להגיש", color: "#d3dbe6" },
  { value: "APPLIED", label: "הוגש", color: "#aac2f2" },
  { value: "SCREEN", label: "שיחת סינון", color: "#f1e3a0" },
  { value: "INTERVIEW", label: "ראיונות", color: "#f3c2b4" },
  { value: "TASK", label: "מטלת בית", color: "#eab0d0" },
  { value: "OFFER", label: "הצעה", color: "#a6e3d2" },
  { value: "REJECTED", label: "נדחה", color: "#f0aabb" },
  { value: "WITHDRAWN", label: "ויתרתי", color: "#e6e9ef" },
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
