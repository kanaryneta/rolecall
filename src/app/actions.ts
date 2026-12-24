"use server";

import { headers } from "next/headers";
import { z } from "zod";
import type { AnswerLevel, JobStatus } from "@/generated/prisma/enums";
import { isAdmin } from "@/lib/admin";
import { parseAllowedEmails } from "@/lib/allowed-emails";
import { auth } from "@/lib/auth";
import { dateToDay, dayToDate, todayInIsrael } from "@/lib/dates";
import { feedbackEmail, feedbackSchema } from "@/lib/feedback";
import { cleanFileName, cvNameFromFile, MAX_FILE_BYTES, MAX_FILES_PER_JOB } from "@/lib/files";
import { LEVEL_VALUES } from "@/lib/interview";
import { fromLegacyBackup } from "@/lib/legacy-backup";
import { authErrorText, MIN_PASSWORD } from "@/lib/login";
import { sendEmail } from "@/lib/mail";
import { sendPushToUser } from "@/lib/push";
import { isPushServiceEndpoint, MAX_PUSH_SUBSCRIPTIONS } from "@/lib/push-endpoint";
import { prisma } from "@/lib/prisma";
import { refreshPages } from "@/lib/refresh-pages";
import { requireUser } from "@/lib/session";
import { statusInfo } from "@/lib/statuses";
import {
  answerSchema,
  backupJob,
  backupSchema,
  contactSchema,
  cvSchema,
  goalSchema,
  idSchema,
  jobInputSchema,
  noteSchema,
  type JobInput,
} from "@/lib/validation/schemas";
import { STATUS_VALUES } from "@/lib/statuses";

// Every action here: who is asking (requireUser), check the input (zod), and
// touch only that user's rows (`userId` in every `where`). Server Actions can
// be called by a direct POST, so none of this can be skipped.

export type ActionResult<T = object> =
  | ({ ok: true } & T)
  | { ok: false; errors: Record<string, string[] | undefined> };

const invalid = (error: z.ZodError) => ({ ok: false as const, errors: z.flattenError(error).fieldErrors });

const today = () => dayToDate(todayInIsrael());

function jobColumns(input: JobInput) {
  return {
    ...input,
    appliedOn: input.appliedOn ? dayToDate(input.appliedOn) : null,
    nextDate: input.nextDate ? dayToDate(input.nextDate) : null,
  };
}

const statusEvent = (status: JobStatus, prefix = "סטטוס") => ({
  kind: "STATUS" as const,
  status,
  text: `${prefix}: ${statusInfo(status).label}`,
});

// ---------- jobs ----------

export async function saveJob(jobId: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const parsed = jobInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const data = jobColumns(parsed.data);

  if (!jobId) {
    const job = await prisma.job.create({
      data: { ...data, userId: user.id, statusSince: today(), events: { create: statusEvent(data.status, "נוסף") } },
      select: { id: true },
    });
    refreshPages();
    return { ok: true, id: job.id };
  }

  const old = await prisma.job.findFirst({ where: { id: jobId, userId: user.id }, select: { status: true } });
  if (!old) return { ok: false, errors: { company: ["המשרה לא נמצאה"] } };
  const changed = old.status !== data.status;
  await prisma.job.update({
    where: { id: jobId, userId: user.id },
    data: {
      ...data,
      ...(changed ? { statusSince: today(), events: { create: statusEvent(data.status) } } : {}),
    },
  });
  refreshPages();
  return { ok: true, id: jobId };
}

// 📌 "נעיצה": a pinned job stays at the top of the list. Kept in the
// `starred` column (it was "משרת חלום"; those jobs became pinned, 21.12.2026).
export async function setPinned(jobId: string, pinned: boolean) {
  const user = await requireUser();
  const id = idSchema.parse(jobId);
  const job = await prisma.job.findFirst({ where: { id, userId: user.id }, select: { updatedAt: true } });
  if (!job) return;
  // updatedAt given as it was: pinning isn't news about the job, so it doesn't
  // move it in "עודכן לאחרונה".
  await prisma.job.update({ where: { id }, data: { starred: z.boolean().parse(pinned), updatedAt: job.updatedAt } });
  refreshPages();
}

export async function setJobStatus(jobId: string, status: JobStatus) {
  const user = await requireUser();
  const id = idSchema.parse(jobId);
  const value = z.enum(STATUS_VALUES).parse(status);
  // One query: only if it's the user's job and the status really changes.
  const { count } = await prisma.job.updateMany({
    where: { id, userId: user.id, NOT: { status: value } },
    data: { status: value, statusSince: today() },
  });
  if (count === 0) return; // not this user's job, or no change
  await prisma.jobEvent.create({ data: { jobId: id, ...statusEvent(value) } });
  refreshPages();
}

// A suggestion from the assistant that the user approved: the new status (if it
// changes) and the line about the message, on the job's timeline.
export async function acceptProposal(jobId: string, status: JobStatus, note: string) {
  const user = await requireUser();
  const id = idSchema.parse(jobId);
  const value = z.enum(STATUS_VALUES).parse(status);
  const text = z.string().trim().max(300).parse(note);
  const job = await prisma.job.findFirst({ where: { id, userId: user.id }, select: { status: true } });
  if (!job) return { ok: false as const };
  const changed = job.status !== value;
  await prisma.job.update({
    where: { id, userId: user.id },
    data: {
      ...(changed ? { status: value, statusSince: today() } : {}),
      events: {
        create: [
          ...(text ? [{ kind: "NOTE" as const, text }] : []),
          ...(changed ? [statusEvent(value)] : []),
        ],
      },
    },
  });
  refreshPages();
  return { ok: true as const };
}

// ---------- "מה דורש טיפול": ✓ and ✕ (src/lib/attention.ts) ----------
// Both can be undone from the message at the bottom ("ביטול"): a tap by mistake
// mustn't lose an interview date.

const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const optionalDay = z.union([daySchema, z.literal("")]);
const toDate = (day: string) => (day ? dayToDate(day) : null);

// What ✓ changes, as it was before: what "ביטול" puts back.
const taskBeforeSchema = z.object({
  nextStep: z.string().max(500),
  nextDate: optionalDay,
  nextTime: z.string().max(5),
  followedUpOn: optionalDay,
  status: z.enum(STATUS_VALUES),
  statusSince: daySchema,
  appliedOn: optionalDay,
});
export type TaskBefore = z.infer<typeof taskBeforeSchema>;

// ✓ "בוצע". A next step: cleared from the job and written in its timeline.
// A follow-up: written, and the 10 days without an answer count from today.
// A wish: becomes "הוגש" today. (A lesson opens the job instead: no action.)
export async function completeTask(jobId: string, kind: "next" | "follow" | "wish") {
  const user = await requireUser();
  const id = idSchema.parse(jobId);
  const what = z.enum(["next", "follow", "wish"]).parse(kind);
  const job = await prisma.job.findFirst({ where: { id, userId: user.id } });
  if (!job || (what === "wish" && job.status !== "WISH")) return null;
  const before: TaskBefore = {
    nextStep: job.nextStep,
    nextDate: job.nextDate ? dateToDay(job.nextDate) : "",
    nextTime: job.nextTime,
    followedUpOn: job.followedUpOn ? dateToDay(job.followedUpOn) : "",
    status: job.status,
    statusSince: dateToDay(job.statusSince),
    appliedOn: job.appliedOn ? dateToDay(job.appliedOn) : "",
  };

  const event =
    what === "next" ? { kind: "NOTE" as const, text: `בוצע: ${job.nextStep || "הצעד הבא"}` }
    : what === "follow" ? { kind: "NOTE" as const, text: "שלחתי מייל מעקב" }
    : statusEvent("APPLIED");
  const data =
    what === "next" ? { nextStep: "", nextDate: null, nextTime: "" }
    : what === "follow" ? { followedUpOn: today() }
    : { status: "APPLIED" as const, statusSince: today(), appliedOn: job.appliedOn ?? today() };
  const [, created] = await prisma.$transaction([
    prisma.job.update({ where: { id }, data }),
    prisma.jobEvent.create({ data: { jobId: id, ...event }, select: { id: true } }),
  ]);
  refreshPages();
  return { before, eventId: created.id };
}

// "ביטול" after ✓: the job as it was, and the timeline line removed.
export async function undoTask(jobId: string, before: TaskBefore, eventId: string) {
  const user = await requireUser();
  const id = idSchema.parse(jobId);
  const b = taskBeforeSchema.parse(before);
  const { count } = await prisma.job.updateMany({
    where: { id, userId: user.id },
    data: {
      nextStep: b.nextStep,
      nextDate: toDate(b.nextDate),
      nextTime: b.nextTime,
      followedUpOn: toDate(b.followedUpOn),
      status: b.status,
      statusSince: dayToDate(b.statusSince),
      appliedOn: toDate(b.appliedOn),
    },
  });
  if (count) await prisma.jobEvent.deleteMany({ where: { id: idSchema.parse(eventId), jobId: id } });
  refreshPages();
}

const taskKeySchema = z.string().regex(/^(next|follow|wish|lesson):\d{4}-\d{2}-\d{2}$/);

// ✕ "לא רלוונטי": this reminder (its key, like "next:2026-12-22") won't show
// again for the job; undo takes it out. Only the last 20 keys are kept:
// older ones are about dates long gone.
export async function dismissTask(jobId: string, key: string, undo = false) {
  const user = await requireUser();
  const id = idSchema.parse(jobId);
  const value = taskKeySchema.parse(key);
  const job = await prisma.job.findFirst({ where: { id, userId: user.id }, select: { dismissed: true, updatedAt: true } });
  if (!job) return;
  const rest = job.dismissed.filter((k) => k !== value);
  await prisma.job.update({
    where: { id },
    // updatedAt as it was: hiding a reminder isn't news about the job.
    data: { dismissed: undo ? rest : [...rest, value].slice(-20), updatedAt: job.updatedAt },
  });
  refreshPages();
}

export async function addNote(jobId: string, note: string) {
  const user = await requireUser();
  const text = noteSchema.parse(note);
  await prisma.job.update({
    where: { id: idSchema.parse(jobId), userId: user.id },
    data: { events: { create: { kind: "NOTE", text } } },
  });
  refreshPages();
}

export async function saveLearned(jobId: string, learned: string) {
  const user = await requireUser();
  await prisma.job.updateMany({
    where: { id: idSchema.parse(jobId), userId: user.id },
    data: { learned: z.string().trim().max(20_000).parse(learned) },
  });
  refreshPages();
}

// Deletes a job and returns it, so "ביטול" (undo) can put it back. Its files
// stay, detached (jobId null), until the next delete: the undo reattaches them.
export async function deleteJob(jobId: string) {
  const user = await requireUser();
  const id = idSchema.parse(jobId);
  const job = await prisma.job.findFirst({
    where: { id, userId: user.id },
    include: { events: true, files: { select: { id: true } } },
  });
  if (!job) return null;
  // Files left by the previous delete (not a CV version's file).
  await prisma.jobFile.deleteMany({ where: { userId: user.id, jobId: null, cvId: null } });
  await prisma.job.deleteMany({ where: { id, userId: user.id } });
  refreshPages();
  return {
    ...job,
    files: undefined,
    fileIds: job.files.map((f) => f.id),
    statusSince: dateToDay(job.statusSince),
    appliedOn: job.appliedOn?.toISOString().slice(0, 10) ?? "",
    nextDate: job.nextDate?.toISOString().slice(0, 10) ?? "",
    events: job.events.map((e) => ({ kind: e.kind, status: e.status, text: e.text, createdAt: e.createdAt.toISOString() })),
  };
}

export async function restoreJob(snapshot: unknown) {
  const user = await requireUser();
  const job = backupJob.parse(snapshot);
  const fileIds = z.array(idSchema).max(MAX_FILES_PER_JOB).catch([]).parse((snapshot as { fileIds?: unknown })?.fileIds);
  const id = await createFromBackup(user.id, job);
  if (fileIds.length) {
    await prisma.jobFile.updateMany({ where: { id: { in: fileIds }, userId: user.id, jobId: null }, data: { jobId: id } });
  }
  refreshPages();
}

async function createFromBackup(userId: string, job: z.infer<typeof backupJob>) {
  const { events = [], appliedOn, nextDate, statusSince, ...rest } = job;
  const created = await prisma.job.create({
    data: {
      ...rest,
      statusSince: statusSince ? dayToDate(statusSince) : undefined,
      appliedOn: appliedOn ? dayToDate(appliedOn) : null,
      nextDate: nextDate ? dayToDate(nextDate) : null,
      userId,
      events: {
        create: events.map((e) => ({
          kind: e.kind,
          status: e.status ?? null,
          text: e.text,
          createdAt: e.createdAt ? new Date(e.createdAt) : undefined,
        })),
      },
    },
    select: { id: true },
  });
  return created.id;
}

// ---------- files ----------

type UploadResult = { ok: true } | { ok: false; error: string };

// A file from "העלאת קובץ": with a jobId, one more file of that job (the
// job card); with a cvId, the CV version's file, replacing the one before;
// with newCv, a new CV version named after the file (the toolbox). The form
// is limited to 4.5 MB in next.config.ts (experimental.serverActions.bodySizeLimit).
export async function uploadFile(form: FormData): Promise<UploadResult> {
  const user = await requireUser();
  const jobId = idSchema.safeParse(form.get("jobId"));
  const cvId = idSchema.safeParse(form.get("cvId"));
  const newCv = form.get("newCv") === "1";
  const file = form.get("file");
  const targets = [jobId.success, cvId.success, newCv].filter(Boolean).length;
  if (!(file instanceof File) || targets !== 1) return { ok: false, error: "לא נבחר קובץ" };
  if (file.size === 0) return { ok: false, error: "הקובץ ריק" };
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: "הקובץ גדול מ-4 מ״ב" };
  const fields = {
    name: cleanFileName(file.name),
    type: (file.type || "application/octet-stream").slice(0, 100),
    size: file.size,
    userId: user.id,
  };

  if (jobId.success) {
    const job = await prisma.job.findFirst({
      where: { id: jobId.data, userId: user.id },
      select: { _count: { select: { files: true } } },
    });
    if (!job) return { ok: false, error: "המשרה לא נמצאה" };
    if (job._count.files >= MAX_FILES_PER_JOB) return { ok: false, error: `אפשר עד ${MAX_FILES_PER_JOB} קבצים למשרה` };
    await prisma.jobFile.create({ data: { ...fields, data: new Uint8Array(await file.arrayBuffer()), jobId: jobId.data } });
  } else if (cvId.success) {
    const cv = await prisma.cvVersion.findFirst({ where: { id: cvId.data, userId: user.id }, select: { id: true } });
    if (!cv) return { ok: false, error: "הגרסה לא נמצאה" };
    const data = new Uint8Array(await file.arrayBuffer());
    await prisma.jobFile.upsert({
      where: { cvId: cv.id },
      create: { ...fields, data, cvId: cv.id },
      update: { ...fields, data, createdAt: new Date() },
    });
  } else {
    const taken = await prisma.cvVersion.findMany({ where: { userId: user.id }, select: { name: true } });
    await prisma.cvVersion.create({
      data: {
        name: cvNameFromFile(file.name, taken.map((c) => c.name)),
        userId: user.id,
        file: { create: { ...fields, data: new Uint8Array(await file.arrayBuffer()) } },
      },
    });
  }
  refreshPages();
  return { ok: true };
}

export async function deleteFile(fileId: string) {
  const user = await requireUser();
  await prisma.jobFile.deleteMany({ where: { id: idSchema.parse(fileId), userId: user.id } });
  refreshPages();
}

// ---------- answers, CV versions, contacts ----------

export async function saveAnswer(id: string | null, input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = answerSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (id) await prisma.answer.updateMany({ where: { id, userId: user.id }, data: parsed.data });
  else await prisma.answer.create({ data: { ...parsed.data, userId: user.id } });
  refreshPages();
  return { ok: true };
}

// Returns what was deleted, so "ביטול" (undo) can put it back.
export async function deleteAnswer(id: string) {
  const user = await requireUser();
  const where = { id: idSchema.parse(id), userId: user.id };
  const answer = await prisma.answer.findFirst({ where, select: { id: true, question: true, answer: true, starred: true, hidden: true, level: true, fromInterview: true, topic: true, hint: true, createdAt: true } });
  await prisma.answer.deleteMany({ where });
  refreshPages();
  return answer ? { ...answer, createdAt: answer.createdAt.toISOString() } : null;
}

export type AnswerSnapshot = NonNullable<Awaited<ReturnType<typeof deleteAnswer>>>;

const answerSnapshot = answerSchema.extend({ id: idSchema, starred: z.boolean(), hidden: z.boolean(), level: z.enum(LEVEL_VALUES).nullable(), fromInterview: z.boolean(), createdAt: z.iso.datetime() });

// "ביטול" after deleting: the same answer, in the same place in the order.
export async function restoreAnswer(snapshot: AnswerSnapshot) {
  const user = await requireUser();
  const { createdAt, ...data } = answerSnapshot.parse(snapshot);
  // The same id as before; skipDuplicates makes a second tap on "ביטול" harmless.
  await prisma.answer.createMany({ data: [{ ...data, createdAt: new Date(createdAt), userId: user.id }], skipDuplicates: true });
  refreshPages();
}

// The star, "hide under an open job", and moving a question from a practice
// interview to the ready answers (and back).
export async function setAnswerFlags(id: string, flags: { starred?: boolean; hidden?: boolean; fromInterview?: boolean }) {
  const user = await requireUser();
  const data = z.object({ starred: z.boolean().optional(), hidden: z.boolean().optional(), fromInterview: z.boolean().optional() }).strict().parse(flags);
  await prisma.answer.updateMany({ where: { id: idSchema.parse(id), userId: user.id }, data });
  refreshPages();
}

// "ידעתי / חלקית / לא ידעתי" on a question; null takes the mark off.
export async function setAnswerLevel(id: string, level: AnswerLevel | null) {
  const user = await requireUser();
  const value = z.enum(LEVEL_VALUES).nullable().parse(level);
  await prisma.answer.updateMany({
    where: { id: idSchema.parse(id), userId: user.id },
    data: { level: value },
  });
  refreshPages();
}

// A past practice interview. Its questions stay in the list.
export async function deleteInterview(id: string) {
  const user = await requireUser();
  await prisma.interview.deleteMany({ where: { id: idSchema.parse(id), userId: user.id } });
  refreshPages();
}

const COMMON_QUESTIONS = [
  "ספר/י על עצמך",
  "למה את/ה רוצה לעבוד אצלנו?",
  "מה החוזקות שלך?",
  "מה נקודת החולשה שלך?",
  "למה את/ה מחפש/ת עבודה עכשיו?",
  "מה ציפיות השכר שלך?",
  "ספר/י על אתגר שפתרת",
  "איפה את/ה רואה את עצמך בעוד 5 שנים?",
  "שאלות שלי למראיין/ת",
];

export async function addCommonQuestions() {
  const user = await requireUser();
  const existing = await prisma.answer.findMany({ where: { userId: user.id }, select: { question: true } });
  const have = new Set(existing.map((a) => a.question));
  await prisma.answer.createMany({
    data: COMMON_QUESTIONS.filter((q) => !have.has(q)).map((question) => ({ question, userId: user.id })),
  });
  refreshPages();
}

export async function saveCv(id: string | null, input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = cvSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const clash = await prisma.cvVersion.findFirst({
    where: { userId: user.id, name: parsed.data.name, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  if (clash) return { ok: false, errors: { name: ["כבר יש גרסה בשם הזה"] } };
  if (id) await prisma.cvVersion.updateMany({ where: { id, userId: user.id }, data: parsed.data });
  else await prisma.cvVersion.create({ data: { ...parsed.data, userId: user.id } });
  refreshPages();
  return { ok: true };
}

export async function deleteCv(id: string) {
  const user = await requireUser();
  await prisma.cvVersion.deleteMany({ where: { id: idSchema.parse(id), userId: user.id } });
  refreshPages();
}

export async function saveContact(id: string | null, input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (id) await prisma.contact.updateMany({ where: { id, userId: user.id }, data: parsed.data });
  else await prisma.contact.create({ data: { ...parsed.data, userId: user.id } });
  refreshPages();
  return { ok: true };
}

export async function deleteContact(id: string) {
  const user = await requireUser();
  await prisma.contact.deleteMany({ where: { id: idSchema.parse(id), userId: user.id } });
  refreshPages();
}

export async function setWeeklyGoal(goal: number) {
  const user = await requireUser();
  await prisma.user.update({ where: { id: user.id }, data: { weeklyGoal: goalSchema.parse(goal) } });
  refreshPages();
}

// ---------- backup ----------

// Adds everything in the backup (never deletes). CV versions whose name
// already exists are skipped.
export async function importBackup(json: string): Promise<ActionResult<{ count: number }>> {
  const user = await requireUser();
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, errors: { json: ["הטקסט אינו גיבוי תקין"] } };
  }
  // A backup from the first version of the app has other field names.
  const parsed = backupSchema.safeParse(fromLegacyBackup(raw));
  if (!parsed.success) return { ok: false, errors: { json: ["הטקסט אינו גיבוי תקין"] } };
  const { jobs, answers, cvs, contacts, weeklyGoal } = parsed.data;

  const existingCvs = new Set(
    (await prisma.cvVersion.findMany({ where: { userId: user.id }, select: { name: true } })).map((c) => c.name),
  );
  for (const job of jobs) await createFromBackup(user.id, job);
  await prisma.answer.createMany({ data: answers.map((a) => ({ ...a, userId: user.id })) });
  await prisma.cvVersion.createMany({
    data: cvs.filter((c) => !existingCvs.has(c.name)).map((c) => ({ ...c, userId: user.id })),
    skipDuplicates: true,
  });
  await prisma.contact.createMany({ data: contacts.map((c) => ({ ...c, userId: user.id })) });
  if (weeklyGoal) await prisma.user.update({ where: { id: user.id }, data: { weeklyGoal } });

  refreshPages();
  return { ok: true, count: jobs.length + answers.length + cvs.length + contacts.length };
}

// "החשבון שלי": a first password for an account that signed up with Google,
// so it can also sign in with a username or email. Better Auth allows this
// only from the server (setPassword); changing an existing password is done
// in the browser with the current one (authClient.changePassword).
export async function setFirstPassword(password: string): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireUser();
  const parsed = z.string().min(MIN_PASSWORD).max(128).safeParse(password);
  if (!parsed.success) return { ok: false, error: authErrorText({ code: "PASSWORD_TOO_SHORT" }) };
  try {
    await auth.api.setPassword({ body: { newPassword: parsed.data }, headers: await headers() });
  } catch (error) {
    const body = (error as { body?: { code?: string } }).body;
    return { ok: false, error: authErrorText({ code: body?.code }) };
  }
  refreshPages();
  return { ok: true };
}

// ---------- feedback and account ----------

// "מצאתם תקלה או רוצים לתת משוב?": emailed to the admins, nothing saved here.
export async function sendFeedback(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireUser();
  const parsed = feedbackSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: z.flattenError(parsed.error).fieldErrors.text?.[0] ?? "ההודעה לא תקינה" };
  const to = parseAllowedEmails(process.env.ADMIN_EMAILS);
  if (!to.length) return { ok: false, error: "שליחת משוב לא מוגדרת עדיין באתר" };
  const from = {
    name: user.name,
    email: user.email,
    username: user.displayUsername || user.username || "",
    isGuest: Boolean(user.isAnonymous),
  };
  const device = ((await headers()).get("user-agent") ?? "").slice(0, 200);
  try {
    await sendEmail(to, feedbackEmail(parsed.data.text, from, parsed.data.page, device), from.isGuest ? undefined : user.email);
  } catch (error) {
    console.error("[feedback] not sent", error);
    return { ok: false, error: "ההודעה לא נשלחה. נסו שוב בעוד רגע." };
  }
  return { ok: true };
}

// "מחיקת חשבון" (src/components/account-dialog.tsx, after a window that says
// it can't be undone): the user and everything in it (jobs, timeline, files,
// contacts, answers, CVs, sessions: all onDelete: Cascade), at once and for
// good. An admin's account can't be deleted here, so the owner's data can't go
// by mistake.
export async function deleteAccount(): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireUser();
  if (isAdmin(user.email)) return { ok: false, error: "חשבון של מנהל/ת האתר לא נמחק מכאן" };
  // Signing out first clears the cookies (their 5-minute cache too), so the
  // browser doesn't keep showing an account that is gone.
  await auth.api.signOut({ headers: await headers() }).catch(() => undefined);
  await prisma.user.deleteMany({ where: { id: user.id } });
  return { ok: true };
}

// ---------- /admin (admins only) ----------

type AdminResult = { ok: true } | { ok: false; error: string };

// The bin next to a person on /admin: their account and everything in it, for
// good, like deleteAccount. The one action that touches another user's rows,
// so it is for admins only, and an admin's account can't be deleted.
export async function adminDeleteUser(id: string): Promise<AdminResult> {
  const me = await requireUser();
  if (!isAdmin(me.email)) return { ok: false, error: "אין הרשאה" };
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false, error: "משתמש לא תקין" };
  const user = await prisma.user.findUnique({ where: { id: parsed.data }, select: { email: true } });
  if (user && isAdmin(user.email)) return { ok: false, error: "חשבון של מנהל/ת האתר לא נמחק מכאן" };
  await prisma.user.deleteMany({ where: { id: parsed.data } });
  refreshPages();
  return { ok: true };
}

// "איפוס הכול" on /admin: every visit in the calendar, all months.
// The accounts stay.
export async function adminResetActivity(): Promise<AdminResult> {
  const me = await requireUser();
  if (!isAdmin(me.email)) return { ok: false, error: "אין הרשאה" };
  await prisma.dailyVisit.deleteMany();
  refreshPages();
  return { ok: true };
}

// "איפוס 21 בדצמ׳" on /admin: the visits of the day chosen in the calendar.
export async function adminResetDay(day: string): Promise<AdminResult> {
  const me = await requireUser();
  if (!isAdmin(me.email)) return { ok: false, error: "אין הרשאה" };
  const parsed = z.iso.date().safeParse(day);
  if (!parsed.success) return { ok: false, error: "יום לא תקין" };
  await prisma.dailyVisit.deleteMany({ where: { day: dayToDate(parsed.data) } });
  refreshPages();
  return { ok: true };
}

// ---------- phone notifications (🔔 > "התראות לטלפון", from student-web) ----------

// What the browser's PushSubscription looks like after JSON.stringify.
// It comes from the browser, so it is validated like any other input.
const subscriptionSchema = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(1000).refine(isPushServiceEndpoint),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

// Saves this browser's subscription for the current user. If the same browser
// was subscribed by someone else before (a shared computer), it moves to the
// current user, but only with the same secret key (`auth`), which only that
// browser has: knowing someone's endpoint address isn't enough.
export async function savePushSubscription(subscription: unknown) {
  const user = await requireUser();
  const parsed = subscriptionSchema.safeParse(subscription);
  if (!parsed.success) return { ok: false };

  const { endpoint, keys } = parsed.data;
  const moved = await prisma.pushSubscription.updateMany({
    where: { endpoint, auth: keys.auth },
    data: { p256dh: keys.p256dh, userId: user.id },
  });
  if (moved.count > 0) return { ok: true };

  const [existing, count] = await Promise.all([
    prisma.pushSubscription.findUnique({ where: { endpoint }, select: { id: true } }),
    prisma.pushSubscription.count({ where: { userId: user.id } }),
  ]);
  if (existing || count >= MAX_PUSH_SUBSCRIPTIONS) return { ok: false };
  await prisma.pushSubscription.create({ data: { endpoint, p256dh: keys.p256dh, auth: keys.auth, userId: user.id } });
  return { ok: true };
}

export async function deletePushSubscription(endpoint: string) {
  const user = await requireUser();
  await prisma.pushSubscription.deleteMany({ where: { endpoint: String(endpoint), userId: user.id } });
}

// "שליחת התראת בדיקה": proves the whole path (server, push service, this
// device) works without waiting for tomorrow morning.
export async function sendTestPush() {
  const user = await requireUser();
  return sendPushToUser(user.id, {
    title: "RoleCall",
    body: "ההתראות עובדות ✓ כל בוקר תגיע התראה עם מה שיש לך היום.",
    url: "/",
    tag: `test-${Date.now()}`,
  });
}
