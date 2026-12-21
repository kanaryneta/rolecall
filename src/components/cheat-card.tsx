"use client";

import { useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import type { JobStatus } from "@/generated/prisma/enums";
import { addNote, saveLearned, setJobStatus, setPinned } from "@/app/actions";
import { MAIL_TYPES, splitWebsite, type MailType } from "@/lib/ai-prompts";
import { relativeDay, shortDateTime, shortDay, type Day } from "@/lib/dates";
import { mailtoLink } from "@/lib/mail-draft";
import { telLink, whatsappLink } from "@/lib/phone";
import { ADVANCED, STATUSES } from "@/lib/statuses";
import type { CvView, JobView } from "@/lib/types";
import { JobFiles } from "@/components/job-files";
import { PinButton } from "@/components/job-list";
import { Icon, isWebLink, WhatsAppIcon } from "@/components/ui";
import type { useAiStream } from "@/components/use-ai-stream";

// "דף השליפה": everything about one job on one screen, for the moment a
// recruiter calls. Also where the job is updated (status, call summary,
// lesson) and where the Claude buttons are.

type Props = {
  job: JobView;
  cv: CvView | undefined;
  today: Day;
  ai: ReturnType<typeof useAiStream>;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
};

export function CheatCard({ job, cv, today, ai, onEdit, onDelete, onClose }: Props) {
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState("");
  const [lesson, setLesson] = useState("");
  const [mailType, setMailType] = useState<MailType>(ADVANCED.includes(job.status) ? "thanks" : "follow");
  const [copied, setCopied] = useState("");
  const [pinned, pinLocally] = useOptimistic(job.starred);
  // On a phone, the card stops after the blue box and "הצג עוד" opens the rest
  // (Neta, 21.12.2026): during a call she needs the facts, not a long scroll.
  // Until she presses it, it opens by itself while Claude writes something
  // new for this job.
  const [more, setMore] = useState<boolean | null>(null);

  const prep = ai.textFor(job.id, "prep");
  const research = ai.textFor(job.id, "research");
  const mail = ai.textFor(job.id, "mail");
  const askLesson = (job.status === "REJECTED" || job.status === "WITHDRAWN") && !job.learned;
  const open = more ?? !!(prep || research || mail);

  function changeStatus(status: JobStatus) {
    startTransition(() => setJobStatus(job.id, status));
  }
  function submitNote() {
    const text = note.trim();
    if (!text) return;
    startTransition(async () => {
      await addNote(job.id, text);
      setNote("");
    });
  }
  function submitLesson() {
    if (!lesson.trim()) return;
    startTransition(() => saveLearned(job.id, lesson));
  }
  async function copyMail() {
    try {
      await navigator.clipboard.writeText(mail?.text ?? "");
      setCopied("הועתק");
    } catch {
      setCopied("לסמן ולהעתיק ידנית");
    }
  }

  const facts: [string, React.ReactNode][] = [
    ["הגשתי", job.appliedOn && `${shortDay(job.appliedOn)} · ${relativeDay(job.appliedOn, today)}`],
    [
      "גרסת קו״ח",
      job.cvName && (
        <>
          {job.cvName}
          {cv?.file ? (
            <>
              {" · "}
              <a href={`/api/files/${cv.file.id}`} target="_blank" rel="noopener">לפתוח</a>
            </>
          ) : (
            cv && isWebLink(cv.link) && (
              <>
                {" · "}
                <a href={cv.link} target="_blank" rel="noopener noreferrer">לפתוח</a>
              </>
            )
          )}
        </>
      ),
    ],
    ["איפה מצאתי", job.source],
    [
      "איש קשר",
      (job.contactName || job.phone) && (
        <>
          {job.contactName}
          {job.contactName && job.phone && " · "}
          {job.phone && <a href={`tel:${job.phone}`} dir="ltr">{job.phone}</a>}
        </>
      ),
    ],
    ["ציפיות שכר שאמרתי", job.salary],
    ["מיקום", [job.location, job.workModel].filter(Boolean).join(" · ")],
    ["הצעד הבא", job.nextStep && [job.nextStep, job.nextDate && shortDay(job.nextDate), job.nextTime].filter(Boolean).join(" · ")],
    [
      "קישורים",
      (isWebLink(job.link) || isWebLink(job.website)) && (
        <>
          {isWebLink(job.link) && <a href={job.link} target="_blank" rel="noopener noreferrer">למודעה</a>}
          {isWebLink(job.link) && isWebLink(job.website) && " · "}
          {isWebLink(job.website) && <a href={job.website} target="_blank" rel="noopener noreferrer">לאתר החברה</a>}
        </>
      ),
    ],
  ];

  const texts: [string, string][] = [
    ["למה אני מתאים/ה", job.fit],
    ["שאלות לשאול", job.questions],
    ["על המשרה", job.description],
    ["הערות", job.notes],
  ];

  const prepText = prep?.text ?? job.prep;
  // While it streams, the research still ends with its "WEBSITE:" line.
  const researchText = splitWebsite(research?.text ?? job.research).text;

  return (
    <article className="card" aria-busy={pending}>
      <div className="head">
        <div>
          <h2 className="pin-h">
            {job.company}
            <span className="tools">
              <PinButton
                company={job.company}
                on={pinned}
                toggle={() =>
                  startTransition(async () => {
                    pinLocally(!pinned);
                    await setPinned(job.id, !pinned);
                  })
                }
              />
              {/* Editing: a pen by the name instead of a button at the bottom (Neta, 21.12.2026). */}
              <button type="button" className="pin" onClick={onEdit} aria-label={`עריכה: ${job.company}`} title="עריכה">
                <Icon name="pen" />
              </button>
            </span>
          </h2>
          <div className="role">{job.role}</div>
        </div>
        <label className="label">
          סטטוס
          <select className="input" value={job.status} disabled={pending} onChange={(e) => changeStatus(e.target.value as JobStatus)}>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="facts">
        {facts.map(([label, value]) =>
          value ? (
            <div key={label}>
              <span>{label}</span>
              <b>{value}</b>
            </div>
          ) : null,
        )}
      </div>

      {askLesson ? (
        <div className="lesson">
          <h4>מה למדתי מהתהליך?</h4>
          <p className="warn">שתי שורות עכשיו יחסכו טעות בראיון הבא.</p>
          <div className="addnote">
            <textarea className="input" value={lesson} onChange={(e) => setLesson(e.target.value)} placeholder="מה הלך טוב, על מה נתקעתי, מה לשפר" aria-label="מה למדתי" />
            <button className="btn sl" disabled={pending} onClick={submitLesson}>שמירה</button>
          </div>
        </div>
      ) : job.learned ? (
        <div className="lesson">
          <h4>מה למדתי</h4>
          <p style={{ whiteSpace: "pre-wrap" }}>{job.learned}</p>
        </div>
      ) : null}

      <button type="button" className="more-btn" aria-expanded={open} aria-controls={`more-${job.id}`} onClick={() => setMore(!open)}>
        {open ? "הצג פחות" : "הצג עוד"} <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>

      <div className="card-more" id={`more-${job.id}`} data-open={open || undefined}>
        {prepText && <AiBlock key={`prep-${!!prep}`} title="הכנה לשיחה" text={prepText} fresh={!!prep} />}

        <div className="cols">
          {texts.map(([label, value]) =>
            value ? (
              <div className="blk" key={label}>
                <h4>{label}</h4>
                <p>{value}</p>
              </div>
            ) : null,
          )}
        </div>

        <JobFiles jobId={job.id} files={job.files} />

        {researchText && (
          <AiBlock key={`research-${!!research}`} title="מחקר על החברה" text={researchText} fresh={!!research}>
            {!research?.busy && job.sources.length > 0 && (
              <p className="src">
                מקורות:{" "}
                {job.sources.map((s, i) => (
                  <span key={s.url}>
                    {i > 0 && " · "}
                    <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title || new URL(s.url).hostname}</a>
                  </span>
                ))}
              </p>
            )}
          </AiBlock>
        )}


        {mail && (
          <div className="blk sp">
            <h4>טיוטת מייל</h4>
            {/* Copy as a small icon in the box's corner. */}
            <div className="tbox">
              <textarea className="input" style={{ minHeight: 200 }} value={mail.text} onChange={(e) => ai.setText(e.target.value)} aria-label="טיוטת מייל" />
              <div className="tbox-tools">
                <button type="button" className="ib" disabled={mail.busy} onClick={copyMail} aria-label="העתקת הטיוטה" title="העתקה">
                  <Icon name={copied === "הועתק" ? "check" : "copy"} />
                </button>
              </div>
            </div>
            <div className="addnote">
              {/* The device's mail app, with the draft (as edited here) and the address. */}
              <a
                className="btn sl"
                href={mailtoLink(mail.text, job.email)}
                aria-disabled={mail.busy || undefined}
                onClick={(e) => mail.busy && e.preventDefault()}
              >
                <Icon name="mail" /> פתיחה באפליקציית המייל
              </a>
              {job.email && (
                <span className="warn">
                  לשלוח אל: <span dir="ltr">{job.email}</span>
                </span>
              )}
              <span className="warn" role="status">{copied}</span>
            </div>
          </div>
        )}

        <div className="blk sp">
          <h4>ציר זמן ושיחות</h4>
          <div className="addnote">
            <input
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitNote()}
              placeholder="סיכום שיחה: עם מי דיברתי, מה סוכם…"
              aria-label="סיכום שיחה"
            />
            <button className="btn sl" disabled={pending || !note.trim()} onClick={submitNote}>הוספה</button>
          </div>
          <ul className="tl">
            {job.events.map((e) => (
              <li key={e.id} className={e.kind === "STATUS" ? "st" : ""}>
                <time>{shortDateTime(e.createdAt)}</time>
                {e.text}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="ai-acts">
        <div className="two">
          <button className="btn" disabled={prep?.busy} onClick={() => ai.run("prep", job.id)}>
            <Icon name="sparkle" /> {job.prep ? "הכנה מחדש" : "הכנה לשיחה"}
          </button>
          <button className="btn" disabled={research?.busy} onClick={() => ai.run("research", job.id)}>
            <Icon name="globe" /> {job.research ? "מחקר מחדש" : "מחקר על חברה"}
          </button>
        </div>
        <div className="mailrow">
          <select className="input" value={mailType} onChange={(e) => setMailType(e.target.value as MailType)} aria-label="סוג מייל">
            {Object.entries(MAIL_TYPES).map(([value, t]) => (
              <option key={value} value={value}>{t.label}</option>
            ))}
          </select>
          <button className="btn" disabled={mail?.busy} onClick={() => { setCopied(""); ai.run("mail", job.id, { mailType }); }}>
            <Icon name="mail" /> טיוטת מייל
          </button>
        </div>
      </div>

      <div className="acts end">
        <button className="btn gh" onClick={onClose}>סגירה</button>
        <button className="btn gh danger" onClick={onDelete}>מחיקה</button>
      </div>

      <CallBar phone={job.phone} email={job.email} />
    </article>
  );
}

// A saved Claude answer (research, prep) is long, so it starts folded to a
// few lines, to keep the card short. One that was just written starts open.
// "לקצר" folds it back and scrolls to its title.
function AiBlock({ title, text, fresh, children }: { title: string; text: string; fresh: boolean; children?: ReactNode }) {
  const [open, setOpen] = useState(fresh);
  const ref = useRef<HTMLDivElement>(null);
  const long = text.length > 350 || text.split("\n").length > 7;
  const folded = long && !open;

  function toggle() {
    setOpen(!open);
    if (open) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  const button = (
    <button className="btn gh sm" onClick={toggle} aria-expanded={open}>
      {open ? "לקצר ▴" : "להציג הכול ▾"}
    </button>
  );

  return (
    <div className="blk sp" ref={ref}>
      <div className="blk-head">
        <h4>{title}</h4>
        {long && button}
      </div>
      <div className={folded ? "ai-text folded" : "ai-text"} onClick={folded ? toggle : undefined}>
        {text}
      </div>
      {long && open && <div className="blk-foot">{button}</div>}
      {!folded && children}
    </div>
  );
}

// On a phone, during a call: big buttons stuck to the bottom of the screen,
// above the page bar, to call back, write on WhatsApp or email the recruiter
// (Neta, 21.12.2026). Only the ones the job has a phone or an email for.
function CallBar({ phone, email }: { phone: string; email: string }) {
  const whatsapp = whatsappLink(phone);
  if (!phone && !email) return null;
  return (
    <div className="call-bar">
      {phone && (
        <a className="btn" href={telLink(phone)}>
          <Icon name="phone" /> חיוג
        </a>
      )}
      {whatsapp && (
        <a className="btn" href={whatsapp} target="_blank" rel="noopener noreferrer">
          <WhatsAppIcon /> וואטסאפ
        </a>
      )}
      {email && (
        <a className="btn" href={`mailto:${email}`}>
          <Icon name="mail" /> מייל
        </a>
      )}
    </div>
  );
}
