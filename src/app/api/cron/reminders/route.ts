import { timingSafeEqual } from "node:crypto";
import { attentionItems } from "@/lib/attention";
import { loadTrackerData } from "@/lib/data";
import { todayInIsrael } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { pushReady, sendPushToUser } from "@/lib/push";
import { morningReminder } from "@/lib/reminders";

// The morning notification ("מה יש היום"). Vercel Cron calls this once a day
// (vercel.json: 06:00 UTC, 8:00 in Israel in winter and 9:00 in summer; on
// the free plan it may come any time in that hour) with
// "Authorization: Bearer <CRON_SECRET>". Anyone else gets 401, so strangers
// can't make the site push messages to people.
function isAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  // Constant-time comparison: the time taken doesn't hint how much matched.
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) return new Response("Unauthorized", { status: 401 });
  if (!pushReady()) return Response.json({ skipped: "VAPID keys not set" });

  const today = todayInIsrael();
  // Only people with at least one device that turned notifications on.
  const users = await prisma.user.findMany({ where: { pushSubscriptions: { some: {} } }, select: { id: true } });

  let notified = 0;
  let sent = 0;
  let removed = 0;
  for (const user of users) {
    const data = await loadTrackerData(user.id);
    const message = morningReminder(attentionItems(data.jobs, today));
    if (!message) continue;
    // One tag per day: today's reminder never silently replaces yesterday's.
    const result = await sendPushToUser(user.id, { ...message, tag: `morning-${today}` });
    notified += 1;
    sent += result.sent;
    removed += result.removed;
  }
  return Response.json({ users: users.length, notified, sent, removed });
}
