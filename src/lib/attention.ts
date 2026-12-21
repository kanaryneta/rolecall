import { daysBetween, relativeDay, urgency, type Day } from "@/lib/dates";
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
// ✓ and ✕ on each item (Neta, 21.12.2026: the system suggests, it doesn't
// force). ✕ "לא רלוונטי" saves the item's `key` on the job (`dismissed`),
// and the item is gone; the key holds the date it's about, so a new date or
// status brings a new reminder. ✓ "בוצע" depends on the `kind`
// (src/app/actions.ts completeTask): a next step is cleared and written in
// the timeline; a follow-up is written and the 10 days count again from it;
// a wish becomes "הוגש"; a lesson opens the job to write it.
//
// Each item has a level, the color of its tag (like StudyPlan, Neta's choice
// 21.12.2026): red "now" (today, late, or a follow-up that's due), yellow
// "soon", gray "later". A next step gets its level from its date (`urgency` in
// dates.ts), the same rule as the color of the job's card.

export const NO_ANSWER_DAYS = 10;
export const WISH_DAYS = 3;
export const LESSON_DAYS = 14;
const LOOK_AHEAD_DAYS = 7;

export type Level = "now" | "soon" | "later";
export type TaskKind = "next" | "follow" | "wish" | "lesson";

export type AttentionItem = {
  job: JobView;
  when: string; // "בעוד 2 ימים 10:30", "12 ימים בלי תשובה"
  task: string;
  urgent: boolean; // today, late, or a follow-up: the morning notification
  level: Level;
  kind: TaskKind;
  key: string; // saved in job.dismissed by ✕
  rank: number; // bigger = higher on the list
};

export function attentionItems(jobs: JobView[], today: Day): AttentionItem[] {
  const items: AttentionItem[] = [];

  for (const job of jobs) {
    const add = (item: Omit<AttentionItem, "job">) => {
      if (!job.dismissed.includes(item.key)) items.push({ job, ...item });
    };

    if (job.nextDate && !isClosed(job.status)) {
      const late = daysBetween(job.nextDate, today); // > 0: the day has passed
      if (late >= -LOOK_AHEAD_DAYS) {
        const past = late > 0;
        const afterCall = past && ADVANCED.includes(job.status) && job.status !== "OFFER";
        add({
          kind: "next",
          key: `next:${job.nextDate}`,
          when: past
            ? `עבר ${relativeDay(job.nextDate, today).replace("לפני ", "")}`
            : `${relativeDay(job.nextDate, today)}${job.nextTime ? ` ${job.nextTime}` : ""}`,
          task: afterCall ? "לשלוח מייל תודה ולעדכן סטטוס" : job.nextStep || "הצעד הבא",
          urgent: late >= 0,
          level: urgency(job.nextDate, today),
          rank: 1000 + late,
        });
      }
    }

    if (job.status === "APPLIED") {
      // From the application, or from the last follow-up (✓) if it came later.
      const followed = job.followedUpOn > job.statusSince;
      const since = followed ? job.followedUpOn : job.statusSince;
      const waiting = daysBetween(since, today);
      if (waiting >= NO_ANSWER_DAYS) {
        add({
          kind: "follow",
          key: `follow:${since}`,
          when: followed ? `${waiting} ימים מאז המעקב` : `${waiting} ימים בלי תשובה`,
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
        add({ kind: "wish", key: `wish:${job.statusSince}`, when: "עדיין לא הוגש", task: "להגיש או להוריד מהרשימה", urgent: false, level: "later", rank: 200 + waiting });
      }
    }

    if (job.status === "REJECTED" && !job.learned) {
      const since = daysBetween(job.statusSince, today);
      if (since <= LESSON_DAYS) {
        add({ kind: "lesson", key: `lesson:${job.statusSince}`, when: "נדחה", task: "לכתוב מה למדתי", urgent: false, level: "later", rank: 100 - since });
      }
    }
  }

  return items.sort((a, b) => b.rank - a.rank);
}
