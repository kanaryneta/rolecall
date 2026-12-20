import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// In development, Next.js reloads modules on every change. Keeping the client on
// globalThis stops each reload from opening a new pool of database connections.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient() {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    // Opening a connection to Neon (us-east-1) from Israel takes about a
    // second; a query on an open one about 0.15s. pg closes idle connections
    // after 10s by default, so in development almost every click opened new
    // ones. Keep them for 5 minutes there. On Vercel the server sits next to
    // the database, so the default is fine.
    idleTimeoutMillis: process.env.NODE_ENV === "production" ? 10_000 : 5 * 60_000,
  });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
