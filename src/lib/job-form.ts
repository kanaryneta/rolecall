import type { JobStatus } from "@/generated/prisma/enums";
import { shortDay } from "@/lib/dates";
import type { JobInputFields } from "@/lib/types";

// The job form (src/components/job-form.tsx) shows what matters first: the
// company and role, the status and the next step. Everything else is in folded
// sections, and each one's line says what is already in it.

export type SectionId = "apply" | "contact" | "details" | "prep" | "notes";

// `empty`: what the section is for, shown until something is in it.
export const SECTIONS: { id: SectionId; title: string; empty: string; fields: (keyof JobInputFields)[] }[] = [
  { id: "apply", title: "ההגשה", empty: "מתי, איפה מצאתי, איזה קו״ח", fields: ["appliedOn", "source", "cvName"] },
  { id: "contact", title: "איש קשר", empty: "שם, טלפון, מייל", fields: ["contactName", "phone", "email"] },
  { id: "details", title: "פרטי המשרה", empty: "מיקום, שכר, קישור, דרישות", fields: ["location", "workModel", "salary", "link", "website", "description"] },
  { id: "prep", title: "הכנה לשיחה", empty: "למה אני מתאים/ה, מה לשאול", fields: ["fit", "questions"] },
  { id: "notes", title: "הערות", empty: "כל מה שכדאי לזכור", fields: ["notes", "learned"] },
];

export const sectionOf = (field: string): SectionId | undefined =>
  SECTIONS.find((s) => (s.fields as string[]).includes(field))?.id;

// Long texts and links are named, not quoted.
const NAMED: Partial<Record<keyof JobInputFields, string>> = {
  link: "קישור למודעה", website: "אתר החברה", description: "תיאור", fit: "למה אני מתאים/ה", questions: "שאלות לשאול", learned: "מה למדתי",
};

// "רון כהן · 054-5550102", or "" when the section is empty.
export function sectionSummary(id: SectionId, values: JobInputFields): string {
  const fields = SECTIONS.find((s) => s.id === id)?.fields ?? [];
  return fields
    .map((key) => {
      const value = String(values[key]).trim();
      if (!value) return "";
      if (key === "appliedOn") return shortDay(value);
      return NAMED[key] ?? value.split("\n")[0];
    })
    .filter(Boolean)
    .join(" · ");
}

// Next steps that fit the status, one tap instead of typing.
const NEXT_STEPS: Record<JobStatus, string[]> = {
  WISH: ["להגיש קורות חיים", "לחפש מי מכיר שם מישהו"],
  APPLIED: ["לשלוח מייל מעקב", "שיחת סינון טלפונית"],
  SCREEN: ["שיחת סינון טלפונית", "לחזור למגייס/ת"],
  INTERVIEW: ["ראיון טכני", "ראיון עם מנהל/ת", "ראיון HR"],
  TASK: ["להגיש את מטלת הבית", "להציג את המטלה"],
  OFFER: ["לתת תשובה על ההצעה", "שיחה על התנאים"],
  REJECTED: [],
  WITHDRAWN: [],
};
export const nextStepIdeas = (status: JobStatus) => NEXT_STEPS[status];

// "company.com/jobs" -> "https://company.com/jobs": nobody types the https.
export function withHttps(value: string): string {
  const url = value.trim();
  if (!url || /:\/\/|^(mailto|tel):/i.test(url) || !/^[^\s.]+(\.[^\s.]+)+$/.test(url)) return url;
  return `https://${url}`;
}

// What the browser can tell before saving. The server checks everything again
// (src/lib/validation/schemas.ts).
export function formErrors(values: JobInputFields): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  if (!values.company.trim()) errors.company = ["חסר שם חברה"];
  if (!values.role.trim()) errors.role = ["חסר תפקיד"];
  if (values.email.trim() && !/^[^\s@]+@[^\s@]+$/.test(values.email.trim())) errors.email = ["כתובת המייל לא נראית תקינה"];
  return errors;
}
