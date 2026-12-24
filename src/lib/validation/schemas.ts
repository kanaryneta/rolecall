import { z } from "zod";
import { isDay } from "@/lib/dates";
import { LEVEL_VALUES } from "@/lib/interview";
import { STATUS_VALUES } from "@/lib/statuses";

// Everything that reaches a Server Action comes from the browser and is
// checked here first. Texts are trimmed and capped so one paste can't fill
// the database.

const text = (max = 200) => z.string().trim().max(max, `עד ${max} תווים`);
const longText = text(20_000);
const day = z.string().trim().refine((v) => v === "" || isDay(v), "תאריך לא תקין");
// Links are shown as links: only real web addresses.
const url = text(2000).refine((v) => v === "" || /^https?:\/\/\S+$/.test(v), "קישור צריך להתחיל ב-https://");

export const jobInputSchema = z.object({
  company: text().min(1, "חסר שם חברה"),
  role: text().min(1, "חסר תפקיד"),
  status: z.enum(STATUS_VALUES),
  appliedOn: day,
  source: text(),
  cvName: text(),
  contactName: text(),
  phone: text(40),
  email: text(),
  location: text(),
  workModel: text(40),
  salary: text(),
  link: url,
  website: url,
  description: longText,
  fit: longText,
  questions: longText,
  notes: longText,
  nextStep: text(),
  nextDate: day,
  nextTime: z
    .string()
    .trim()
    .refine((v) => v === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), "שעה לא תקינה"),
  starred: z.boolean(),
  learned: longText,
});

export type JobInput = z.infer<typeof jobInputSchema>;

export const answerSchema = z.object({
  question: text(300).min(1, "חסרה שאלה"),
  answer: longText,
  topic: text(60).default(""),
  hint: text(300).default(""),
});

export const cvSchema = z.object({
  name: text().min(1, "חסר שם לגרסה"),
  forRoles: text(),
  link: url,
  notes: longText,
});

export const contactSchema = z.object({
  name: text().min(1, "חסר שם"),
  org: text(),
  kind: text(60),
  phone: text(40),
  email: text(),
  notes: longText,
});

export const noteSchema = text(5000).min(1);
export const idSchema = z.string().min(1).max(40);
export const goalSchema = z.number().int().min(1).max(200);

// A full backup (the "גיבוי" button), for restoring. Unknown fields are
// dropped; missing ones get defaults.
export const backupJob = jobInputSchema.partial().extend({
  company: text().min(1),
  role: text(),
  status: z.enum(STATUS_VALUES).catch("APPLIED"),
  statusSince: day.optional(),
  research: longText.optional(),
  prep: longText.optional(),
  events: z
    .array(
      z.object({
        kind: z.enum(["STATUS", "NOTE"]),
        status: z.enum(STATUS_VALUES).nullable().optional(),
        text: text(5000),
        createdAt: z.iso.datetime().optional(),
      }),
    )
    .max(500)
    .optional(),
});

export const backupSchema = z.object({
  jobs: z.array(backupJob).max(2000).default([]),
  answers: z
    .array(
      answerSchema.extend({
        starred: z.boolean().default(false),
        hidden: z.boolean().default(false),
        level: z.enum(LEVEL_VALUES).nullable().default(null),
        fromInterview: z.boolean().default(false),
      }),
    )
    .max(500)
    .default([]),
  cvs: z.array(cvSchema).max(200).default([]),
  contacts: z.array(contactSchema).max(2000).default([]),
  weeklyGoal: goalSchema.optional(),
});

export type Backup = z.infer<typeof backupSchema>;
