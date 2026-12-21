import { countPing } from "@/lib/activity";
import { isAdmin } from "@/lib/admin";
import { dayToDate, todayInIsrael } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

// POST /api/activity: "still here", once a minute while the site is open and
// on screen (src/components/activity-ping.tsx). Adds to the day's numbers in
// DailyActivity; per person only the time of the last counted minute is kept.
export async function POST() {
  const session = await getSession();
  if (!session) return new Response(null, { status: 401 });
  const { id, email } = session.user;
  if (isAdmin(email)) return new Response(null, { status: 204 });

  const now = new Date();
  const user = await prisma.user.findUnique({ where: { id }, select: { lastActiveAt: true } });
  if (!user) return new Response(null, { status: 401 });
  const add = countPing(user.lastActiveAt, now);
  if (!add) return new Response(null, { status: 204 });

  // Only if nobody counted this minute in the meantime (two tabs at once).
  const claimed = await prisma.user.updateMany({
    where: { id, lastActiveAt: user.lastActiveAt },
    data: { lastActiveAt: now },
  });
  if (!claimed.count) return new Response(null, { status: 204 });

  const day = dayToDate(todayInIsrael(now));
  await prisma.dailyActivity.upsert({
    where: { day },
    create: { day, ...add },
    update: { minutes: { increment: add.minutes }, users: { increment: add.users } },
  });
  return new Response(null, { status: 204 });
}
