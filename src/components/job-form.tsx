"use client";

import { useState, useTransition } from "react";
import type { JobStatus } from "@/generated/prisma/enums";
import { saveJob } from "@/app/actions";
import type { Day } from "@/lib/dates";
import { STATUSES } from "@/lib/statuses";
import type { ContactView, CvView, JobInputFields, JobView } from "@/lib/types";
import { Field, Icon, Modal } from "@/components/ui";

const SOURCES = ["LinkedIn", "אתר החברה", "חבר מביא חבר", "AllJobs", "דרושים", "JobMaster", "חברת השמה", "Facebook"];

function emptyJob(today: Day): JobInputFields {
  return {
    company: "", role: "", status: "APPLIED", appliedOn: today, source: "", cvName: "", contactName: "",
    phone: "", email: "", location: "", workModel: "", salary: "", link: "", website: "", description: "", fit: "",
    questions: "", notes: "", nextStep: "", nextDate: "", nextTime: "", starred: false, learned: "",
  };
}

const pick = (job: JobView): JobInputFields => {
  const { company, role, status, appliedOn, source, cvName, contactName, phone, email, location, workModel, salary,
    link, website, description, fit, questions, notes, nextStep, nextDate, nextTime, starred, learned } = job;
  return { company, role, status, appliedOn, source, cvName, contactName, phone, email, location, workModel, salary,
    link, website, description, fit, questions, notes, nextStep, nextDate, nextTime, starred, learned };
};

type Props = {
  job: JobView | null; // null = a new job
  preset?: Partial<JobInputFields>;
  today: Day;
  cvs: CvView[];
  contacts: ContactView[];
  onClose: () => void;
  onSaved: (id: string) => void;
};

export function JobForm({ job, preset, today, cvs, contacts, onClose, onSaved }: Props) {
  const [values, setValues] = useState<JobInputFields>(() => (job ? pick(job) : { ...emptyJob(today), ...preset }));
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [pending, startTransition] = useTransition();
  const [posting, setPosting] = useState("");
  const [fill, setFill] = useState({ busy: false, msg: "" });

  const set = <K extends keyof JobInputFields>(key: K, value: JobInputFields[K]) => setValues((v) => ({ ...v, [key]: value }));
  const text = (key: keyof JobInputFields) => ({
    value: String(values[key]),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(key, e.target.value as never),
    className: "input",
  });

  // Picking a saved contact fills in their phone and email when empty.
  function pickContact(name: string) {
    const contact = contacts.find((c) => c.name === name.trim());
    setValues((v) => ({
      ...v,
      contactName: name,
      phone: v.phone || contact?.phone || "",
      email: v.email || contact?.email || "",
    }));
  }

  async function autofill() {
    if (!posting.trim()) return;
    setFill({ busy: true, msg: "Claude קורא את המודעה…" });
    try {
      const response = await fetch("/api/ai/fill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: posting }),
      });
      const found = await response.json();
      if (!response.ok) throw new Error(found?.error);
      // Fill only the empty fields: never overwrite what was typed.
      const filled: Partial<JobInputFields> = {};
      for (const key of ["company", "role", "location", "workModel", "contactName", "phone", "email", "salary", "description", "website"] as const) {
        const value = typeof found[key] === "string" ? found[key].trim() : "";
        if (value && !values[key].trim()) filled[key] = value;
      }
      const link = posting.match(/https?:\/\/\S+/)?.[0];
      if (link && !values.link) filled.link = link;
      const count = Object.keys(filled).length;
      setValues((v) => ({ ...v, ...filled }));
      setFill({ busy: false, msg: count ? `מולאו ${count} שדות. כדאי לעבור עליהם לפני שמירה.` : "לא נמצאו פרטים חדשים למילוי." });
    } catch (error) {
      setFill({ busy: false, msg: error instanceof Error && error.message ? error.message : "המילוי האוטומטי לא הצליח כרגע." });
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await saveJob(job?.id ?? null, values);
      if (result.ok) onSaved(result.id);
      else setErrors(result.errors);
    });
  }

  return (
    <Modal onClose={onClose}>
      <form onSubmit={submit}>
        <h2>{job ? "עריכת משרה" : "משרה חדשה"}</h2>

        {!job && (
          <div className="ai-box">
            <p><b>קיצור דרך:</b> להדביק כאן את מודעת הדרושים (או את המייל מהמגייס/ת), ו-Claude ימלא את השדות.</p>
            <textarea className="input" value={posting} onChange={(e) => setPosting(e.target.value)} placeholder="הדבקת טקסט המודעה…" aria-label="טקסט המודעה" />
            <div className="foot" style={{ marginTop: 8 }}>
              <button type="button" className="btn sl" disabled={fill.busy || !posting.trim()} onClick={autofill}>
                <Icon name="sparkle" /> מלא אוטומטית
              </button>
              <span className="warn">{fill.msg}</span>
            </div>
          </div>
        )}

        <div className="fg">
          <Field label="חברה *" error={errors.company}><input {...text("company")} required /></Field>
          <Field label="תפקיד *" error={errors.role}><input {...text("role")} required /></Field>
          <Field label="סטטוס">
            <select {...text("status")} onChange={(e) => set("status", e.target.value as JobStatus)}>
              {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </Field>
          <Field label="תאריך הגשה" error={errors.appliedOn}><input type="date" {...text("appliedOn")} /></Field>
          <Field label="איפה מצאתי"><input list="sources" placeholder="לינקדאין, חבר מביא חבר…" {...text("source")} /></Field>
          <Field label="גרסת קו״ח שנשלחה"><input list="cvs" placeholder="בחירה מהרשימה או הקלדה" {...text("cvName")} /></Field>
          <Field label="מגייס/ת / איש קשר">
            <input list="contacts" {...text("contactName")} onChange={(e) => pickContact(e.target.value)} />
          </Field>
          <Field label="טלפון"><input type="tel" dir="ltr" {...text("phone")} /></Field>
          <Field label="מייל" error={errors.email}><input type="email" dir="ltr" {...text("email")} /></Field>
          <Field label="מיקום"><input {...text("location")} /></Field>
          <Field label="מודל עבודה">
            <select {...text("workModel")}>
              <option value=""></option>
              <option>משרד</option>
              <option>היברידי</option>
              <option>מהבית</option>
            </select>
          </Field>
          <Field label="ציפיות שכר שאמרתי"><input placeholder="מה נאמר בפועל" {...text("salary")} /></Field>
          <Field label="קישור למודעה" error={errors.link}><input type="url" dir="ltr" placeholder="https://" {...text("link")} /></Field>
          <Field label="אתר החברה" error={errors.website}><input type="url" dir="ltr" placeholder="https://" {...text("website")} /></Field>
          <Field label="על המשרה (תקציר ודרישות)" wide><textarea {...text("description")} /></Field>
          <Field label="למה אני מתאים/ה (2–3 נקודות להגיד בשיחה)" wide><textarea {...text("fit")} /></Field>
          <Field label="שאלות שאני רוצה לשאול" wide><textarea {...text("questions")} /></Field>
          <Field label="הערות" wide><textarea {...text("notes")} /></Field>
          <Field label="הצעד הבא"><input placeholder="ראיון טכני, לשלוח תיק עבודות…" {...text("nextStep")} /></Field>
          <Field label="תאריך" error={errors.nextDate}><input type="date" {...text("nextDate")} /></Field>
          <Field label="שעה" error={errors.nextTime}><input type="time" {...text("nextTime")} /></Field>
          <Field label="עדיפות">
            <select className="input" value={values.starred ? "1" : "0"} onChange={(e) => set("starred", e.target.value === "1")}>
              <option value="0">רגילה</option>
              <option value="1">משרת חלום</option>
            </select>
          </Field>
          <Field label="מה למדתי מהתהליך" wide><textarea placeholder="מה הלך טוב, מה לשפר בפעם הבאה" {...text("learned")} /></Field>
        </div>

        <datalist id="sources">{SOURCES.map((s) => <option key={s} value={s} />)}</datalist>
        <datalist id="cvs">{cvs.map((c) => <option key={c.id} value={c.name}>{c.forRoles}</option>)}</datalist>
        <datalist id="contacts">{contacts.map((c) => <option key={c.id} value={c.name}>{c.org}</option>)}</datalist>

        <div className="foot">
          <button className="btn pri" type="submit" disabled={pending}>{pending ? "שומר…" : "שמירה"}</button>
          <button className="btn" type="button" onClick={onClose}>ביטול</button>
        </div>
      </form>
    </Modal>
  );
}
