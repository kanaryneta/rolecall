import { randomUUID } from "node:crypto";
import { countsAsMinute } from "@/lib/activity";
import { isAdmin } from "@/lib/admin";
import { dayToDate, todayInIsrael } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

// POST /api/activity: "still here", once a minute while the site is open and
// on screen (src/components/activity-ping.tsx). Adds a minute to
// today's visit of this person (DailyVisit), which doesn't say whose it is.
export async function POST() {
  const session = await getSession();
  if (!session) return new Response(null, { status: 401 });
  const { id, email } = session.user;
  if (isAdmin(email)) return new Response(null, { status: 204 });

  const now = new Date();
  const user = await prisma.user.findUnique({ where: { id }, select: { lastActiveAt: true, visitId: true, isAnonymous: true } });
  if (!user) return new Response(null, { status: 401 });
  if (!countsAsMinute(user.lastActiveAt, now)) return new Response(null, { status: 204 });

  // The first minute of the day opens a new visit, with a random id.
  const today = todayInIsrael(now);
  const sameDay = user.lastActiveAt && todayInIsrael(user.lastActiveAt) === today;
  const visitId = (sameDay && user.visitId) || randomUUID();

  // Only if nobody counted this minute in the meantime (two tabs at once).
  const claimed = await prisma.user.updateMany({
    where: { id, lastActiveAt: user.lastActiveAt },
    data: { lastActiveAt: now, visitId },
  });
  if (!claimed.count) return new Response(null, { status: 204 });

  await prisma.dailyVisit.upsert({
    where: { id: visitId },
    create: { id: visitId, day: dayToDate(today), isGuest: Boolean(user.isAnonymous) },
    update: { minutes: { increment: 1 } },
  });
  // Visits that are over lose their link to the person.
  if (!sameDay) {
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    await prisma.user.updateMany({ where: { visitId: { not: null }, lastActiveAt: { lt: dayAgo } }, data: { visitId: null } });
  }
  return new Response(null, { status: 204 });
}
