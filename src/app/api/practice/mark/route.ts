import { markSchema } from "@/lib/practice";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

// "ידעתי / חלקית / לא ידעתי" on a card. POST /api/practice/mark { id, level }.
// Not a Server Action: an action refreshes the page, and that would close the
// practice when a new version of the site is out (like the interview's feedback).

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  const body = markSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return new Response("Bad request", { status: 400 });
  const { id, level } = body.data;
  await prisma.answer.updateMany({ where: { id, userId: session.user.id }, data: { level } });
  return Response.json({ ok: true });
}
