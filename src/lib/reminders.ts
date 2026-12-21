import type { AttentionItem } from "@/lib/attention";
import type { PushMessage } from "@/lib/push";

// The 🔔: system messages about what to do, from "מה דורש טיפול"
// (src/lib/attention.ts). In the site every item is a message; on the phone,
// one notification each morning with what matters today.

// One message's key: the same job and task with a new timing ("בעוד 2 ימים"
// that became "היום") is a new message, so it shows as new again.
export const reminderKey = (item: Pick<AttentionItem, "task" | "when"> & { job: { id: string } }) =>
  `${item.job.id}|${item.task}|${item.when}`;

// How many of the items weren't seen yet on this device.
export function unseenCount(items: AttentionItem[], seen: ReadonlySet<string>) {
  return items.filter((i) => !seen.has(reminderKey(i))).length;
}

const MAX_LINES = 3;

// The morning notification: today's and late steps and the follow-ups that
// are due (the urgent items), at most MAX_LINES of them and how many more.
// Nothing urgent: no notification (null), so the phone doesn't buzz for nothing.
export function morningReminder(items: AttentionItem[]): Omit<PushMessage, "tag"> | null {
  const urgent = items.filter((i) => i.urgent);
  if (!urgent.length) return null;
  const lines = urgent.slice(0, MAX_LINES).map((i) => `${i.when} · ${i.job.company}: ${i.task}`);
  const more = urgent.length - MAX_LINES;
  if (more > 0) lines.push(more === 1 ? "ועוד משימה אחת" : `ועוד ${more} משימות`);
  return {
    title: urgent.length === 1 ? "RoleCall · משימה אחת להיום" : `RoleCall · ${urgent.length} משימות להיום`,
    body: lines.join("\n"),
    url: "/?p=week",
    badge: urgent.length,
  };
}
