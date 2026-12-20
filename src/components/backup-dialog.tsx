"use client";

import { useState, useTransition } from "react";
import { importBackup } from "@/app/actions";
import { statusInfo } from "@/lib/statuses";
import type { TrackerData } from "@/lib/types";
import { Modal } from "@/components/ui";

// "גיבוי וייצוא": copy the jobs as a table (paste into Excel or Google
// Sheets), copy a full backup as JSON, or restore one.

const COLUMNS: [keyof TrackerData["jobs"][number], string][] = [
  ["company", "חברה"], ["role", "תפקיד"], ["status", "סטטוס"], ["appliedOn", "הוגש"], ["source", "מקור"],
  ["cvName", "קו״ח"], ["contactName", "איש קשר"], ["phone", "טלפון"], ["email", "מייל"], ["location", "מיקום"],
  ["workModel", "מודל"], ["salary", "שכר"], ["nextStep", "הצעד הבא"], ["nextDate", "מתי"], ["link", "קישור"],
  ["notes", "הערות"], ["learned", "מה למדתי"],
];

// What a job keeps in a backup (ids and dates the database sets are left out).
const BACKUP_FIELDS = [
  "company", "role", "status", "appliedOn", "source", "cvName", "contactName", "phone", "email", "location",
  "workModel", "salary", "link", "description", "fit", "questions", "notes", "nextStep", "nextDate", "nextTime",
  "starred", "learned", "prep", "research",
] as const satisfies (keyof TrackerData["jobs"][number])[];

export function BackupDialog({ data, onClose }: { data: TrackerData; onClose: () => void }) {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [pending, startTransition] = useTransition();

  async function copy(value: string, done: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMsg(done);
    } catch {
      setText(value);
      setMsg("ההעתקה נחסמה. הטקסט בתיבה, אפשר להעתיק ידנית.");
    }
  }

  const table = () =>
    [
      COLUMNS.map((c) => c[1]).join("\t"),
      ...data.jobs.map((j) =>
        COLUMNS.map(([key]) => (key === "status" ? statusInfo(j.status).label : String(j[key] ?? "")).replace(/[\t\n]/g, " ")).join("\t"),
      ),
    ].join("\n");

  const backup = () =>
    JSON.stringify(
      {
        jobs: data.jobs.map((job) => ({
          ...Object.fromEntries(BACKUP_FIELDS.map((key) => [key, job[key]])),
          events: [...job.events].reverse().map(({ kind, status, text, createdAt }) => ({ kind, status, text, createdAt })),
        })),
        answers: data.answers.map(({ question, answer }) => ({ question, answer })),
        cvs: data.cvs.map(({ name, forRoles, link, notes }) => ({ name, forRoles, link, notes })),
        contacts: data.contacts.map(({ name, org, kind, phone, email, notes }) => ({ name, org, kind, phone, email, notes })),
        weeklyGoal: data.weeklyGoal,
      },
      null,
      1,
    );

  function restore() {
    startTransition(async () => {
      const result = await importBackup(text);
      setMsg(result.ok ? `יובאו ${result.count} פריטים.` : "הטקסט אינו גיבוי תקין.");
    });
  }

  return (
    <Modal onClose={onClose}>
      <div className="in">
        <h2>גיבוי וייצוא</h2>
        <p>להעתיק את המשרות כטבלה (להדבקה באקסל או בגוגל שיטס), או גיבוי מלא של הכול. לשחזור: להדביק גיבוי בתיבה או לבחור קובץ. השחזור מוסיף, ולא מוחק כלום.</p>
        <div className="foot">
          <button className="btn sl" onClick={() => copy(table(), "הועתק. להדביק בגיליון.")}>העתקה כטבלה</button>
          <button className="btn" onClick={() => copy(backup(), "הגיבוי הועתק. לשמור אותו בקובץ או במייל לעצמך.")}>העתקת גיבוי מלא</button>
        </div>
        <label className="label" style={{ marginTop: 16 }}>
          שחזור מגיבוי
          <textarea className="input" dir="ltr" value={text} onChange={(e) => setText(e.target.value)} placeholder='{"jobs": [...]}' />
        </label>
        <div className="foot">
          <input
            type="file"
            accept=".json,application/json"
            aria-label="קובץ גיבוי"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) setText(await file.text());
            }}
          />
          <button className="btn pri" disabled={pending || !text.trim()} onClick={restore}>ייבוא</button>
          <button className="btn" onClick={onClose}>סגירה</button>
        </div>
        <p className="warn" role="status">{msg}</p>
      </div>
    </Modal>
  );
}
