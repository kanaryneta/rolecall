import { STATUSES } from "@/lib/statuses";

// The first version of this app was a single page (a Claude artifact) with
// its own field names. A backup from it is translated here into the current
// backup shape, which backupSchema then checks as usual. A current backup
// passes through unchanged.

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");

// Old keys whose name changed. Keys with the same name (company, role, phone,
// email, location, salary, link, fit, notes, nextDate, nextTime, learned,
// prep, research) are copied as they are.
const JOB_KEYS: Record<string, string> = {
  applied: "appliedOn",
  cv: "cvName",
  contact: "contactName",
  model: "workModel",
  desc: "description",
  ask: "questions",
  next: "nextStep",
  star: "starred",
};
const SAME = ["company", "role", "source", "phone", "email", "location", "salary", "link", "fit", "notes", "nextDate", "nextTime", "learned", "prep", "research"];

const statusFromLabel = (text: string) => STATUSES.find((s) => text === `סטטוס: ${s.label}`)?.value ?? null;

function isLegacyJob(job: unknown) {
  return isObject(job) && ("log" in job || "applied" in job || "desc" in job || (typeof job.status === "string" && job.status === job.status.toLowerCase()));
}

function convertJob(job: Raw): Raw {
  const out: Raw = {};
  for (const key of SAME) if (key in job) out[key] = job[key];
  for (const [from, to] of Object.entries(JOB_KEYS)) if (from in job) out[to] = job[from];
  out.starred = Boolean(job.star);
  out.status = str(job.status).toUpperCase();
  if (typeof job.lastStatus === "string") out.statusSince = job.lastStatus;
  const log = Array.isArray(job.log) ? job.log.filter(isObject) : [];
  out.events = log.map((entry) => ({
    kind: entry.k === "status" ? "STATUS" : "NOTE",
    status: entry.k === "status" ? statusFromLabel(str(entry.t)) : null,
    text: str(entry.t),
    createdAt: typeof entry.d === "string" && !Number.isNaN(Date.parse(entry.d)) ? new Date(entry.d).toISOString() : undefined,
  }));
  return out;
}

export function fromLegacyBackup(raw: unknown): unknown {
  // The very first version backed up only a list of jobs.
  const backup: Raw = Array.isArray(raw) ? { jobs: raw } : isObject(raw) ? raw : {};
  const jobs = Array.isArray(backup.jobs) ? backup.jobs : [];
  const out: Raw = { ...backup, jobs: jobs.map((j) => (isLegacyJob(j) ? convertJob(j as Raw) : j)) };

  if (Array.isArray(backup.answers)) {
    out.answers = backup.answers.filter(isObject).map((a) => ("q" in a ? { question: str(a.q), answer: str(a.a) } : a));
  }
  if (Array.isArray(backup.cvs)) {
    // Extra keys (old ids, "created") are dropped later by backupSchema.
    out.cvs = backup.cvs.filter(isObject).map((cv) => ("for" in cv ? { ...cv, forRoles: cv.for } : cv));
  }
  const settings = Array.isArray(backup.meta) ? backup.meta.filter(isObject).find((m) => m.id === "settings") : undefined;
  if (settings && typeof settings.goal === "number" && out.weeklyGoal === undefined) out.weeklyGoal = settings.goal;
  delete out.meta;
  return out;
}
