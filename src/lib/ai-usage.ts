import { dailyAiLimit, withinLimit } from "@/lib/ai-limit";
import { dayToDate, todayInIsrael } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

// Counts one call to Claude for today and says whether it is allowed
// (src/lib/ai-limit.ts). Users without a limit are not counted. One upsert,
// so two calls at the same moment can't both slip past the limit.
export async function takeAiCredit(user: { id: string; email: string }) {
  const limit = dailyAiLimit(user.email, process.env.ALLOWED_EMAILS);
  if (limit === null) return true;
  const day = dayToDate(todayInIsrael());
  const usage = await prisma.aiUsage.upsert({
    where: { userId_day: { userId: user.id, day } },
    create: { userId: user.id, day, count: 1 },
    update: { count: { increment: 1 } },
  });
  return withinLimit(usage.count, limit);
}
