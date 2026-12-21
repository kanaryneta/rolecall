import { daysBetween, relativeDay, type Day } from "@/lib/dates";
import { ADVANCED, isClosed } from "@/lib/statuses";
import type { JobView } from "@/lib/types";

// "מה דורש טיפול": what the job hunt needs from me now. The rules:
//
// 1. A next step dated up to 7 days ahead, or already past (overdue). A past
//    interview or screening call turns into "send a thank-you email and
//    update the status".
// 2. Applied, and no change for NO_ANSWER_DAYS days: send a follow-up.
// 3. On the wish list for WISH_DAYS days and still not sent.
// 4. Rejected in the last LESSON_DAYS days with no lesson written.
//
// Sorted by urgency: overdue first (the oldest on top), then upcoming (the
// nearest on top), then follow-ups, wishes and lessons.
//
// Each item has a level, the color of its tag (like StudyPlan, Neta's choice
// 21.12.2026): red "now" (today, late, or a follow-up that's due), yellow
// "soon" (in SOON_DAYS days or less), gray "later" (the rest).

export const NO_ANSWER_DAYS = 10;
export const WISH_DAYS = 3;
export const LESSON_DAYS = 14;
export const SOON_DAYS = 3;
const LOOK_AHEAD_DAYS = 7;

export type Level = "now" | "soon" | "later";

export type AttentionItem = {
  job: JobView;
  when: string; // "בעוד 2 ימים 10:30", "12 ימים בלי תשובה"
  task: string;
  urgent: boolean; // today, late, or a follow-up: the morning notification
  level: Level;
  rank: number; // bigger = higher on the list
};

export function attentionItems(jobs: JobView[], today: Day): AttentionItem[] {
  const items: AttentionItem[] = [];

  for (const job of jobs) {
    if (job.nextDate && !isClosed(job.status)) {
      const late = daysBetween(job.nextDate, today); // > 0: the day has passed
      if (late >= -LOOK_AHEAD_DAYS) {
        const past = late > 0;
        const afterCall = past && ADVANCED.includes(job.status) && job.status !== "OFFER";
        items.push({
          job,
          when: past
            ? `עבר ${relativeDay(job.nextDate, today).replace("לפני ", "")}`
            : `${relativeDay(job.nextDate, today)}${job.nextTime ? ` ${job.nextTime}` : ""}`,
          task: afterCall ? "לשלוח מייל תודה ולעדכן סטטוס" : job.nextStep || "הצעד הבא",
          urgent: late >= 0,
          level: late >= 0 ? "now" : late >= -SOON_DAYS ? "soon" : "later",
          rank: 1000 + late,
        });
      }
    }

    if (job.status === "APPLIED") {
      const waiting = daysBetween(job.statusSince, today);
      if (waiting >= NO_ANSWER_DAYS) {
        items.push({
          job,
          when: `${waiting} ימים בלי תשובה`,
          task: "לשלוח מייל מעקב או לבדוק סטטוס",
          urgent: true,
          level: "now",
          rank: 500 + waiting,
        });
      }
    }

    if (job.status === "WISH") {
      const waiting = daysBetween(job.createdAt.slice(0, 10), today);
      if (waiting >= WISH_DAYS) {
        items.push({ job, when: "עדיין לא הוגש", task: "להגיש או להוריד מהרשימה", urgent: false, level: "later", rank: 200 + waiting });
      }
    }

    if (job.status === "REJECTED" && !job.learned) {
      const since = daysBetween(job.statusSince, today);
      if (since <= LESSON_DAYS) {
        items.push({ job, when: "נדחה", task: "לכתוב מה למדתי", urgent: false, level: "later", rank: 100 - since });
      }
    }
  }

  return items.sort((a, b) => b.rank - a.rank);
}
