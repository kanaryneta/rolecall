"use client";

import { useId, useOptimistic, useRef, useState, useTransition, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import type { JobStatus } from "@/generated/prisma/enums";
import { addNote, saveLearned, setJobStatus, setPinned } from "@/app/actions";
import { MAIL_TYPES, splitWebsite, type MailType } from "@/lib/ai-prompts";
import { relativeDay, shortDateTime, shortDay, urgency, type Day } from "@/lib/dates";
import { mailtoLink } from "@/lib/mail-draft";
import { telLink, whatsappLink } from "@/lib/phone";
import { ADVANCED, isClosed, STATUSES, statusInfo } from "@/lib/statuses";
import type { CvView, JobView } from "@/lib/types";
import { JobFiles } from "@/components/job-files";
import { PinButton } from "@/components/job-list";
import { Icon, isWebLink, WhatsAppIcon } from "@/components/ui";
import { Slide } from "@/components/slide";
import type { useAiStream } from "@/components/use-ai-stream";

// The job card: everything about one job on one screen, for the moment a
// recruiter calls. Also where the job is updated (status, call summary,
// lesson) and where the Claude buttons are.
// The name, the status and the next step are always in sight; the rest is in
// four tabs, one subject at a time ("too much information").

type Tab = "info" | "prep" | "log" | "files";
const TABS: { id: Tab; label: string }[] = [
  { id: "info", label: "פרטים" },
  { id: "prep", label: "הכנה" },
  { id: "log", label: "שיחות" },
  { id: "files", label: "קבצים" },
];

type Props = {
  job: JobView;
  cv: CvView | undefined;
  today: Day;
  ai: ReturnType<typeof useAiStream>;
  onEdit: () => void;
  onAddCv: () => void; // to the CV page, when the version has no file yet
  onInterview: () => void; // a practice interview for this job
  onDelete: () => void;
  onClose: () => void;
};

export function JobCard({ job, cv, today, ai, onEdit, onAddCv, onInterview, onDelete, onClose }: Props) {
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState("");
  const [lesson, setLesson] = useState("");
  const [mailType, setMailType] = useState<MailType>(ADVANCED.includes(job.status) ? "thanks" : "follow");
  const [copied, setCopied] = useState("");
  const [pinned, pinLocally] = useOptimistic(job.starred);
  const prep = ai.textFor(job.id, "prep");
  const research = ai.textFor(job.id, "research");
  const mail = ai.textFor(job.id, "mail");
  const askLesson = (job.status === "REJECTED" || job.status === "WITHDRAWN") && !job.learned;
  // Until a tab is picked: the one where Claude is writing something new.
  const [picked, setPicked] = useState<Tab | null>(null);
  const tab: Tab = picked ?? (prep || research ? "prep" : mail ? "log" : "info");
  const tabId = useId();

  // Arrow keys move between tabs; in Hebrew the next one is on the left.
  function moveTab(e: KeyboardEvent<HTMLElement>) {
    const step = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = TABS.findIndex((t) => t.id === tab);
    const next = TABS[(i + step + TABS.length) % TABS.length].id;
    setPicked(next);
    document.getElementById(`${tabId}-${next}`)?.focus();
  }
  const panel = (id: Tab) => ({
    role: "tabpanel", id: `${tabId}-p-${id}`, "aria-labelledby": `${tabId}-${id}`, hidden: tab !== id, className: "jt-panel",
  });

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

  // The version's file, or its link (Drive…). The whole row opens it: during a
  // call the recruiter is looking at the same page.
  const cvUrl = cv?.file ? `/api/files/${cv.file.id}` : cv && isWebLink(cv.link) ? cv.link : "";

  // First what a recruiter's call needs.
  const facts: [string, React.ReactNode][] = [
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
    ["שכר", job.salary],
    ["הגשתי", job.appliedOn && `${shortDay(job.appliedOn)} · ${relativeDay(job.appliedOn, today)}`],
    [
      "גרסת קו״ח",
      job.cvName && (
        <span className="cv-row">
          <span>{job.cvName}</span>
          {cvUrl ? (
            <a className="cv-open" href={cvUrl} target="_blank" rel="noopener noreferrer" aria-label={`פתיחת הקובץ של ${job.cvName}`}>
              <Icon name="file" /> פתיחה
            </a>
          ) : (
            <button type="button" className="cv-open" onClick={onAddCv}>להוספת קובץ</button>
          )}
        </span>
      ),
    ],
    ["מיקום", [job.location, job.workModel].filter(Boolean).join(" · ")],
    ["מקור", job.source],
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

  const texts = (list: [string, string][]) =>
    list.map(([label, value]) =>
      value ? (
        <div className="blk" key={label}>
          <h4>{label}</h4>
          <p>{value}</p>
        </div>
      ) : null,
    );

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
              {/* Editing: a pen by the name instead of a button at the bottom. */}
              <button type="button" className="pin" onClick={onEdit} aria-label={`עריכה: ${job.company}`} title="עריכה">
                <Icon name="pen" />
              </button>
            </span>
          </h2>
          <div className="role">{job.role}</div>
        </div>
        <select
          className="st-pick"
          style={{ "--c": statusInfo(job.status).color } as CSSProperties}
          value={job.status}
          disabled={pending}
          aria-label="סטטוס"
          onChange={(e) => changeStatus(e.target.value as JobStatus)}
        >
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </div>

      {!isClosed(job.status) && (job.nextStep || job.nextDate) && (
        <div className={`nx u-${job.nextDate ? urgency(job.nextDate, today) : "later"}`}>
          <Icon name="calendar" />
          <div>
            <b>{job.nextStep || "הצעד הבא"}</b>
            {job.nextDate && <span>{[relativeDay(job.nextDate, today), shortDay(job.nextDate), job.nextTime].filter(Boolean).join(" · ")}</span>}
          </div>
        </div>
      )}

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

      <Slide className="jt" role="tablist" aria-label="חלקי המשרה" onKeyDown={moveTab}>
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`${tabId}-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`${tabId}-p-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setPicked(t.id)}
          >
            {t.label}
            {t.id === "files" && job.files.length > 0 && <small>{job.files.length}</small>}
          </button>
        ))}
      </Slide>

      <div {...panel("info")}>
        <dl className="facts">
          {facts.map(([label, value]) =>
            value ? (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ) : null,
          )}
        </dl>
        {texts([["על המשרה", job.description], ["הערות", job.notes]])}
      </div>

      <div {...panel("prep")}>
        {texts([["למה אני מתאים/ה", job.fit], ["שאלות לשאול", job.questions]])}
        {prepText && <AiBlock key={`prep-${!!prep}`} title="הכנה לשיחה" text={prepText} fresh={!!prep} />}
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

        {!job.fit && !job.questions && !prepText && !researchText && (
          <p className="warn">עוד אין כאן הכנה. קלוד יכול לכתוב אותה לפי פרטי המשרה.</p>
        )}
        <div className="ai-acts">
          <div className="two">
            <button className="btn" disabled={prep?.busy} onClick={() => ai.run("prep", job.id)}>
              <Icon name="sparkle" /> {job.prep ? "הכנה מחדש" : "הכנה לשיחה"}
            </button>
            <button className="btn" disabled={research?.busy} onClick={() => ai.run("research", job.id)}>
              <Icon name="globe" /> {job.research ? "מחקר מחדש" : "מחקר על חברה"}
            </button>
          </div>
          <button className="btn" onClick={onInterview}><Icon name="chat" /> ראיון לתרגול</button>
        </div>
      </div>

      <div {...panel("log")}>
        <div>
          <div className="addnote">
            <input
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitNote()}
              placeholder="מה סוכם בשיחה?"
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
        <div className="ai-acts">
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
      </div>

      <div {...panel("files")}>
        <JobFiles jobId={job.id} files={job.files} />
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
//. Only the ones the job has a phone or an email for.
// One strong button, the call, and light circles beside it.
function CallBar({ phone, email }: { phone: string; email: string }) {
  const whatsapp = whatsappLink(phone);
  if (!phone && !email) return null;
  return (
    <div className="call-bar">
      {phone && (
        <a className="btn main" href={telLink(phone)}>
          <Icon name="phone" /> חיוג
        </a>
      )}
      {whatsapp && (
        <a className="btn rd wa-b" href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label="וואטסאפ" title="וואטסאפ">
          <WhatsAppIcon />
        </a>
      )}
      {email && (
        <a className={phone ? "btn rd ml-b" : "btn main"} href={`mailto:${email}`} aria-label="מייל" title="מייל">
          <Icon name="mail" /> {!phone && "מייל"}
        </a>
      )}
    </div>
  );
}
