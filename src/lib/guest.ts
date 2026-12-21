import { dayToDate, todayInIsrael, type Day } from "@/lib/dates";
import { demoData, guestCutoff } from "@/lib/demo-data";
import { prisma } from "@/lib/prisma";

// "כניסה כאורח" (Neta's choice, 21.12.2026): recruiters who open the site
// from her CV look around without signing up. Each guest is an anonymous user
// of their own (Better Auth's anonymous plugin, src/lib/auth.ts) with the demo
// job hunt (src/lib/demo-data.ts), so no guest sees Neta's data or another
// guest's. Claude works for a guest like for anyone not on ALLOWED_EMAILS
// (DAILY_AI_LIMIT a day). A guest account and everything in it is deleted
// GUEST_DAYS days after it was opened (src/lib/demo-data.ts).

// A demo event's time: that day in the morning, Israel time, a few minutes
// apart so the timeline keeps its order.
function eventTime(day: Day, index: number) {
  return new Date(dayToDate(day).getTime() + (7 * 60 + index * 20) * 60 * 1000);
}

// Fills a new guest account with the demo job hunt. One transaction: all of
// it or none.
export async function fillGuestAccount(userId: string) {
  const demo = demoData(todayInIsrael());
  await prisma.$transaction([
    ...demo.jobs.map(({ events, appliedOn, statusSince, nextDate, ...job }) =>
      prisma.job.create({
        data: {
          ...job,
          userId,
          appliedOn: appliedOn ? dayToDate(appliedOn) : null,
          statusSince: dayToDate(statusSince),
          nextDate: nextDate ? dayToDate(nextDate) : null,
          // Opened on the day of its first event: "רוצה להגיש" counts from it.
          createdAt: eventTime(events[0]?.day ?? statusSince, 0),
          events: {
            create: events.map((e, i) => ({ kind: e.kind, status: e.status ?? null, text: e.text, createdAt: eventTime(e.day, i) })),
          },
        },
      }),
    ),
    prisma.contact.createMany({ data: demo.contacts.map((c) => ({ ...c, userId })) }),
    prisma.answer.createMany({ data: demo.answers.map((a) => ({ ...a, userId })) }),
    prisma.cvVersion.createMany({ data: demo.cvs.map((c) => ({ ...c, userId })) }),
  ]);
}

// One more guest today, for /admin (DailyActivity.guests). Their minutes on
// the site are counted like anyone's (src/app/api/activity/route.ts).
export async function countNewGuest(now = new Date()) {
  const day = dayToDate(todayInIsrael(now));
  await prisma.dailyActivity.upsert({ where: { day }, create: { day, guests: 1 }, update: { guests: { increment: 1 } } });
}

// Deletes the guest accounts older than GUEST_DAYS, with everything in them
// (the database cascades from User). Runs whenever a new guest comes in, so
// it needs no scheduled job.
export async function deleteOldGuests(now = new Date()) {
  const { count } = await prisma.user.deleteMany({ where: { isAnonymous: true, createdAt: { lt: guestCutoff(now) } } });
  return count;
}
