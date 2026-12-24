"use client";

import { useEffect, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import type { JobStatus } from "@/generated/prisma/enums";
import { saveJob } from "@/app/actions";
import { addDays, relativeDay, type Day } from "@/lib/dates";
import { formErrors, nextStepIdeas, SECTIONS, sectionOf, sectionSummary, withHttps, type SectionId } from "@/lib/job-form";
import { isClosed, STATUSES } from "@/lib/statuses";
import type { ContactView, CvView, JobInputFields, JobView } from "@/lib/types";
import { Field, Icon, Modal } from "@/components/ui";

const SOURCES = ["LinkedIn", "אתר החברה", "חבר מביא חבר", "AllJobs", "דרושים", "JobMaster", "חברת השמה", "Facebook"];
const WORK_MODELS = ["משרד", "היברידי", "מהבית"];
const SECTION_ICONS = { apply: "send", contact: "users", details: "briefcase", prep: "chat", notes: "pen" } as const;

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

// One tap instead of typing. A second tap on the chosen one clears it.
function Chips({ label, options, value, onPick }: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onPick: (value: string) => void;
}) {
  if (!options.length) return null;
  return (
    <div className="jf-chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onPick(o.value === value ? "" : o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
const same = (values: string[]) => values.map((value) => ({ value, label: value }));

type Props = {
  job: JobView | null; // null = a new job
  preset?: Partial<JobInputFields>;
  toDescription?: boolean; // opens at "על המשרה" (from the practice interview)
  today: Day;
  cvs: CvView[];
  contacts: ContactView[];
  onClose: () => void;
  onSaved: (id: string) => void;
};

export function JobForm({ job, preset, toDescription, today, cvs, contacts, onClose, onSaved }: Props) {
  const [initial] = useState<JobInputFields>(() => (job ? pick(job) : { ...emptyJob(today), ...preset }));
  const [values, setValues] = useState(initial);
  // Folded, except a section that something was already typed for (a phone
  // number from the search box).
  const [open, setOpen] = useState<SectionId[]>(() => toDescription ? ["details"] : Object.entries(preset ?? {}).flatMap(([key, value]) => (value ? sectionOf(key) ?? [] : [])));
  const formRef = useRef<HTMLFormElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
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

  // A new job on the wish list wasn't sent yet, so it has no date of sending.
  function pickStatus(status: JobStatus) {
    setValues((v) => {
      if (job) return { ...v, status };
      if (status === "WISH") return { ...v, status, appliedOn: v.appliedOn === today ? "" : v.appliedOn };
      return { ...v, status, appliedOn: v.status === "WISH" && !v.appliedOn ? today : v.appliedOn };
    });
  }

  const toggle = (id: SectionId) => setOpen((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  // A mistake inside a folded section opens it, and the first one is scrolled
  // into view (without the cursor: the keyboard waits for a tap).
  function showErrors(found: Record<string, string[] | undefined>) {
    setErrors(found);
    setOpen((ids) => [...new Set([...ids, ...Object.keys(found).flatMap((key) => sectionOf(key) ?? [])])]);
  }
  useEffect(() => {
    formRef.current?.querySelector(".err")?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [errors]);

  // Only scrolled to, without the cursor: the keyboard waits for a tap.
  useEffect(() => {
    if (toDescription) descriptionRef.current?.scrollIntoView({ block: "center" });
  }, [toDescription]);

  // Closing without saving asks first, but only if something was changed.
  const mayClose = () =>
    (!posting.trim() && (Object.keys(values) as (keyof JobInputFields)[]).every((key) => values[key] === initial[key])) ||
    window.confirm("לסגור בלי לשמור את השינויים?");
  const cancel = () => { if (mayClose()) onClose(); };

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
    const input = { ...values, link: withHttps(values.link), website: withHttps(values.website) };
    setValues(input);
    const found = formErrors(input);
    if (Object.keys(found).length) return showErrors(found);
    startTransition(async () => {
      const result = await saveJob(job?.id ?? null, input);
      if (result.ok) onSaved(result.id);
      else showErrors(result.errors);
    });
  }

  const closed = isClosed(values.status);
  const learned = (
    <Field label="מה למדתי מהתהליך" wide><textarea placeholder="מה הלך טוב, מה לשפר בפעם הבאה" {...text("learned")} /></Field>
  );
  const urlField = (key: "link" | "website", label: string) => (
    <Field label={label} error={errors[key]}>
      <input type="url" inputMode="url" dir="ltr" placeholder="https://" {...text(key)} onBlur={() => set(key, withHttps(values[key]))} />
    </Field>
  );

  const sections: Record<SectionId, ReactNode> = {
    apply: (
      <>
        <div className="jf-f">
          <Field label="תאריך הגשה" error={errors.appliedOn}><input type="date" {...text("appliedOn")} /></Field>
          <Chips label="תאריך הגשה" value={values.appliedOn} onPick={(v) => set("appliedOn", v)}
            options={[today, addDays(today, -1)].map((day) => ({ value: day, label: relativeDay(day, today) }))} />
        </div>
        <div className="jf-f">
          <Field label="גרסת קו״ח שנשלחה"><input {...text("cvName")} /></Field>
          <Chips label="גרסאות קו״ח" value={values.cvName} onPick={(v) => set("cvName", v)} options={same(cvs.map((c) => c.name))} />
        </div>
        <div className="jf-f w">
          <Field label="איפה מצאתי"><input {...text("source")} /></Field>
          <Chips label="איפה מצאתי" value={values.source} onPick={(v) => set("source", v)} options={same(SOURCES)} />
        </div>
      </>
    ),
    contact: (
      <>
        <Field label="מגייס/ת / איש קשר" wide>
          <input list="contacts" {...text("contactName")} onChange={(e) => pickContact(e.target.value)} />
        </Field>
        <Field label="טלפון" error={errors.phone}><input type="tel" dir="ltr" {...text("phone")} /></Field>
        <Field label="מייל" error={errors.email}><input type="email" dir="ltr" {...text("email")} /></Field>
      </>
    ),
    details: (
      <>
        <Field label="מיקום"><input {...text("location")} /></Field>
        <div className="label">
          מודל עבודה
          <Chips label="מודל עבודה" value={values.workModel} onPick={(v) => set("workModel", v)} options={same([...new Set([...WORK_MODELS, initial.workModel, values.workModel])].filter(Boolean))} />
        </div>
        <Field label="ציפיות שכר שאמרתי" wide><input placeholder="מה נאמר בפועל" {...text("salary")} /></Field>
        {urlField("link", "קישור למודעה")}
        {urlField("website", "אתר החברה")}
        <Field label="על המשרה (תקציר ודרישות)" wide><textarea ref={descriptionRef} placeholder="אפשר להדביק כאן את דרישות המשרה מהמודעה" {...text("description")} /></Field>
      </>
    ),
    prep: (
      <>
        <Field label="למה אני מתאים/ה (2–3 נקודות להגיד בשיחה)" wide><textarea {...text("fit")} /></Field>
        <Field label="שאלות שאני רוצה לשאול" wide><textarea {...text("questions")} /></Field>
      </>
    ),
    notes: (
      <>
        <Field label="הערות" wide><textarea {...text("notes")} /></Field>
        {!closed && learned}
      </>
    ),
  };

  return (
    <Modal onClose={onClose} mayClose={mayClose}>
      {/* noValidate: the browser can't point at a field in a folded section. */}
      <form onSubmit={submit} className="jf" ref={formRef} noValidate>
        <div className="jf-top">
          <h2>{job ? "עריכת משרה" : "משרה חדשה"}</h2>
          <button type="button" className="jf-x" aria-label="סגירה" onClick={cancel}><Icon name="x" /></button>
        </div>

        {!job && (
          <div className="jf-paste">
            <label htmlFor="posting"><Icon name="sparkle" /> מדביקים מודעה, ו-Claude ממלא</label>
            <textarea id="posting" className="input" rows={1} value={posting} onChange={(e) => setPosting(e.target.value)} placeholder="טקסט המודעה או המייל מהמגייס/ת" />
            {posting.trim() && (
              <button type="button" className="btn sl" disabled={fill.busy} onClick={autofill}>{fill.busy ? "ממלא…" : "מילוי הטופס"}</button>
            )}
            <p role="status">{fill.msg}</p>
          </div>
        )}

        <div className="jf-card jf-id">
          <Field label="חברה" error={errors.company}><input {...text("company")} required autoComplete="off" placeholder="שם החברה" /></Field>
          <Field label="תפקיד" error={errors.role}><input {...text("role")} required autoComplete="off" placeholder="למשל Full Stack Developer" /></Field>
        </div>

        <fieldset className="jf-status">
          <legend>איפה זה עומד?</legend>
          <div>
            {STATUSES.map((s) => (
              <label key={s.value} style={{ "--c": s.color } as CSSProperties}>
                <input type="radio" name="status" value={s.value} checked={values.status === s.value} onChange={() => pickStatus(s.value)} />
                <Icon name={s.icon} />
                {s.label}
              </label>
            ))}
          </div>
        </fieldset>

        {/* A closed job has no next step, only what was learned from it. */}
        {closed ? (
          <div className="jf-card">{learned}</div>
        ) : (
          <div className="jf-card jf-next">
            <div className="jf-f">
              <Field label="הצעד הבא" error={errors.nextStep}><input placeholder="מה קורה עכשיו?" {...text("nextStep")} /></Field>
              <Chips label="הצעות לצעד הבא" value={values.nextStep} onPick={(v) => set("nextStep", v)} options={same(nextStepIdeas(values.status))} />
            </div>
            <div className="jf-f">
              <div className="jf-when">
                <Field label="תאריך" error={errors.nextDate}><input type="date" {...text("nextDate")} /></Field>
                <Field label="שעה" error={errors.nextTime}><input type="time" {...text("nextTime")} /></Field>
              </div>
              <Chips label="תאריך הצעד הבא" value={values.nextDate} onPick={(v) => set("nextDate", v)}
                options={[0, 1, 2, 7].map((n) => ({ value: addDays(today, n), label: n === 7 ? "בעוד שבוע" : n === 2 ? "מחרתיים" : relativeDay(addDays(today, n), today) }))} />
            </div>
          </div>
        )}

        <div className="jf-card jf-secs">
          {SECTIONS.map(({ id, title, empty }) => {
            const isOpen = open.includes(id);
            const summary = sectionSummary(id, closed ? { ...values, learned: "" } : values);
            return (
              <section key={id}>
                <h3>
                  <button type="button" aria-expanded={isOpen} aria-controls={`jf-${id}`} onClick={() => toggle(id)}>
                    <Icon name={SECTION_ICONS[id]} />
                    <span>
                      <b>{title}</b>
                      {!isOpen && <small className={summary ? "has" : undefined}><bdi>{summary || empty}</bdi></small>}
                    </span>
                    <Icon name={isOpen ? "minus" : summary ? "chevron" : "plus"} />
                  </button>
                </h3>
                <div className="fg" id={`jf-${id}`} hidden={!isOpen}>{sections[id]}</div>
              </section>
            );
          })}
        </div>

        <datalist id="contacts">{contacts.map((c) => <option key={c.id} value={c.name}>{c.org}</option>)}</datalist>

        <div className="foot">
          <button className="btn pri" type="submit" disabled={pending}>{pending ? "שומר…" : job ? "שמירה" : "הוספת המשרה"}</button>
          <button className="btn" type="button" onClick={cancel}>ביטול</button>
        </div>
      </form>
    </Modal>
  );
}
