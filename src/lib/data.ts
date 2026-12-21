import type { Prisma } from "@/generated/prisma/client";
import { isAdmin } from "@/lib/admin";
import { activityReport } from "@/lib/activity";
import { addDays, dateToDay, dayToDate, todayInIsrael, type Day } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import type { AccountView, JobView, Source, TrackerData } from "@/lib/types";

// Never the bytes: the page would carry every file.
const fileSelect = { id: true, name: true, type: true, size: true, createdAt: true } satisfies Prisma.JobFileSelect;
const toFileView = (f: Prisma.JobFileGetPayload<{ select: typeof fileSelect }>) => ({ ...f, createdAt: f.createdAt.toISOString() });

const jobInclude = {
  events: { orderBy: { createdAt: "desc" } },
  files: { select: fileSelect, orderBy: { createdAt: "asc" } },
} satisfies Prisma.JobInclude;
type JobRow = Prisma.JobGetPayload<{ include: typeof jobInclude }>;

function toSources(value: Prisma.JsonValue): Source[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    item && typeof item === "object" && !Array.isArray(item) && typeof item.url === "string"
      ? [{ url: item.url, title: typeof item.title === "string" ? item.title : "" }]
      : [],
  );
}

export function toJobView(row: JobRow): JobView {
  return {
    id: row.id,
    company: row.company,
    role: row.role,
    status: row.status,
    appliedOn: row.appliedOn ? dateToDay(row.appliedOn) : "",
    statusSince: dateToDay(row.statusSince),
    source: row.source,
    cvName: row.cvName,
    contactName: row.contactName,
    phone: row.phone,
    email: row.email,
    location: row.location,
    workModel: row.workModel,
    salary: row.salary,
    link: row.link,
    website: row.website,
    description: row.description,
    fit: row.fit,
    questions: row.questions,
    notes: row.notes,
    nextStep: row.nextStep,
    nextDate: row.nextDate ? dateToDay(row.nextDate) : "",
    nextTime: row.nextTime,
    starred: row.starred,
    learned: row.learned,
    dismissed: row.dismissed,
    followedUpOn: row.followedUpOn ? dateToDay(row.followedUpOn) : "",
    prep: row.prep,
    research: row.research,
    sources: toSources(row.sources),
    files: row.files.map(toFileView),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    events: row.events.map((e) => ({
      id: e.id,
      kind: e.kind,
      status: e.status,
      text: e.text,
      createdAt: e.createdAt.toISOString(),
    })),
  };
}

// Everything the home page shows, in one round of queries that run together
// (the database is in the US: each query that waits for another costs time).
export async function loadTrackerData(userId: string): Promise<TrackerData> {
  const [jobs, answers, cvs, contacts, user] = await Promise.all([
    prisma.job.findMany({ where: { userId }, include: jobInclude, orderBy: { updatedAt: "desc" } }),
    // Answers added together share a time; the id keeps their order.
    prisma.answer.findMany({ where: { userId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] }),
    prisma.cvVersion.findMany({ where: { userId }, include: { file: { select: fileSelect } }, orderBy: { createdAt: "asc" } }),
    prisma.contact.findMany({ where: { userId }, orderBy: { name: "asc" } }),
    prisma.user.findUnique({ where: { id: userId }, select: { weeklyGoal: true } }),
  ]);

  return {
    jobs: jobs.map(toJobView),
    answers: answers.map(({ id, question, answer, starred, hidden }) => ({ id, question, answer, starred, hidden })),
    cvs: cvs.map(({ id, name, forRoles, link, notes, file }) => ({
      id, name, forRoles, link, notes, file: file ? toFileView(file) : null,
    })),
    contacts: contacts.map(({ id, name, org, kind, phone, email, notes, updatedAt }) => ({
      id, name, org, kind, phone, email, notes, updatedAt: updatedAt.toISOString(),
    })),
    weeklyGoal: user?.weeklyGoal ?? 10,
  };
}

// "החשבון שלי". A Google-only account has no password until one is set there.
export async function loadAccount(userId: string): Promise<AccountView> {
  const [user, credential] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true, username: true, displayUsername: true, isAnonymous: true } }),
    prisma.account.findFirst({ where: { userId, providerId: "credential", password: { not: null } }, select: { id: true } }),
  ]);
  return {
    id: userId,
    name: user?.name ?? "",
    email: user?.email ?? "",
    username: user?.displayUsername || user?.username || "",
    hasPassword: Boolean(credential),
    isAdmin: user ? isAdmin(user.email) : false,
    isGuest: Boolean(user?.isAnonymous),
  };
}

// One job with its timeline, only if it belongs to the user.
export async function loadJob(userId: string, jobId: string) {
  const row = await prisma.job.findFirst({ where: { id: jobId, userId }, include: jobInclude });
  return row ? toJobView(row) : null;
}

// ---------- /admin (Neta only, src/app/admin/page.tsx) ----------

export const ADMIN_DAYS = 30;

// The users table and the activity numbers. Account details only: never
// anyone's jobs, contacts or notes.
export async function loadAdminData(today: Day) {
  const [users, activity] = await Promise.all([
    // Guests ("כניסה כאורח") are not listed: they are counted per day in
    // DailyActivity.guests.
    prisma.user.findMany({
      // (`not: true` alone would also drop rows where it is empty.)
      where: { OR: [{ isAnonymous: false }, { isAnonymous: null }] },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        displayUsername: true,
        emailVerified: true,
        createdAt: true,
        accounts: { select: { providerId: true } },
      },
    }),
    prisma.dailyActivity.findMany({ where: { day: { gte: dayToDate(addDays(today, -(ADMIN_DAYS - 1))) } } }),
  ]);
  return {
    users: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      username: u.displayUsername || u.username || "",
      emailVerified: u.emailVerified,
      signedUp: todayInIsrael(u.createdAt),
      google: u.accounts.some((a) => a.providerId === "google"),
      password: u.accounts.some((a) => a.providerId === "credential"),
    })),
    activity: activityReport(
      activity.map((a) => ({ day: dateToDay(a.day), users: a.users, minutes: a.minutes, guests: a.guests })),
      today,
      ADMIN_DAYS,
    ),
  };
}
