import { contentDisposition, isViewable } from "@/lib/files";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

// GET /api/files/[id]: one of the user's files. PDFs and images open in the
// browser; anything else downloads. `sandbox` keeps even an opened file from
// running scripts as this site.
export async function GET(_request: Request, ctx: RouteContext<"/api/files/[id]">) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  const { id } = await ctx.params;
  const file = await prisma.jobFile.findFirst({
    where: { id, userId: session.user.id },
    select: { name: true, type: true, data: true },
  });
  if (!file) return new Response("Not found", { status: 404 });
  const inline = isViewable(file.type);
  return new Response(file.data, {
    headers: {
      "Content-Type": inline ? file.type : "application/octet-stream",
      "Content-Disposition": contentDisposition(file.name, inline),
      "Content-Security-Policy": "sandbox; frame-ancestors 'none'",
      "Cache-Control": "private, no-store",
    },
  });
}
