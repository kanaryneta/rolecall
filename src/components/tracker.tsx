"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { deleteJob, restoreJob } from "@/app/actions";
import { attentionItems } from "@/lib/attention";
import type { Day } from "@/lib/dates";
import { jobsOfContact, phoneDigits, quickSearch } from "@/lib/search";
import type { Greet } from "@/lib/greeting";
import { firstName } from "@/lib/names";
import type { AccountView, JobInputFields, TrackerData } from "@/lib/types";
import { parseView, viewUrl, type Open, type Page } from "@/lib/view";
import { ActivityPing } from "@/components/activity-ping";
import { Assistant } from "@/components/assistant";
import { AccountDialog, DeleteAccountDialog } from "@/components/account-dialog";
import { AppBadge } from "@/components/app-badge";
import { Bell } from "@/components/bell";
import { A11yButton, AccountButton, AppMenu } from "@/components/app-menu";
import { BackupDialog } from "@/components/backup-dialog";
import { JobCard } from "@/components/job-card";
import { FeedbackDialog } from "@/components/feedback-dialog";
import { ItemForm, type ItemKind } from "@/components/item-form";
import { JobForm } from "@/components/job-form";
import { JobList } from "@/components/job-list";
import { Logo } from "@/components/logo";
import { ReadyAnswers } from "@/components/ready-answers";
import { Contacts } from "@/components/contacts";
import { Cvs } from "@/components/cvs";
import { Interview, PastInterviews } from "@/components/interview";
import { InterviewerFace } from "@/components/interviewer-face";
import { splitAnswers } from "@/lib/answers";
import { Practice } from "@/components/practice";
import { PracticeQuestions } from "@/components/practice-questions";
import { Answers, Lessons, WeekCalendar } from "@/components/sections";
import { Icon, StatusPill } from "@/components/ui";
import { Slide } from "@/components/slide";
import { Attention, Numbers, WeeklyGoal } from "@/components/week-boxes";
import { useAiStream } from "@/components/use-ai-stream";

// The signed-in site: five pages (משרות, השבוע, קו״ח, הכנה לראיון, אנשי
// קשר) under one menu, at the top on a computer and at the bottom on a phone.
// On a phone the account's buttons live behind a round button (src/components/app-menu.tsx).
// The data comes from the server once (src/lib/data.ts), so moving between
// pages is instant: the page and the open card are kept in the address
// (src/lib/view.ts). Every change goes through a Server Action
// (src/app/actions.ts), after which the server sends fresh data.

const NAV: { page: Page; label: string; short?: string; icon: Parameters<typeof Icon>[0]["name"] }[] = [
  { page: "jobs", label: "משרות", icon: "briefcase" },
  { page: "week", label: "השבוע", icon: "calendar" },
  { page: "cv", label: "קו״ח", icon: "file" },
  { page: "prep", label: "הכנה לראיון", short: "הכנה", icon: "chat" },
  { page: "contacts", label: "אנשי קשר", short: "אנשים", icon: "users" },
];

// toDescription: opened from the practice interview, which waits under it.
type JobFormState = { id: string | null; preset?: Partial<JobInputFields>; toDescription?: boolean } | null;

export function Tracker({ data, account, greet, today }: { data: TrackerData; account: AccountView; greet: Greet; today: Day }) {
  const [query, setQuery] = useState("");
  const { page, open } = parseView(useSearchParams());
  // True once this visit has moved between pages: "חזרה" can then go back.
  const moved = useRef(false);
  const [jobForm, setJobForm] = useState<JobFormState>(null);
  const [itemForm, setItemForm] = useState<{ kind: ItemKind; id: string | null } | null>(null);
  const [interview, setInterview] = useState<{ jobId: string | null } | null>(null);
  const [practicing, setPracticing] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [, startTransition] = useTransition();
  const ai = useAiStream();
  const searchRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const found = quickSearch(query, data.jobs, data.contacts);
  const openJob = open?.type === "job" ? data.jobs.find((j) => j.id === open.id) : undefined;
  const openContact = open?.type === "contact" ? data.contacts.find((c) => c.id === open.id) : undefined;

  // "/" jumps to the search, from anywhere on the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select, dialog");
      if (e.key === "/" && !typing) {
        e.preventDefault();
        // From another page: to the jobs page first, then the search.
        if (!searchRef.current) {
          window.history.pushState(null, "", "/");
          moved.current = true;
        }
        setTimeout(() => {
          searchRef.current?.focus();
          searchRef.current?.select();
        }, 50);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Opening a card from the list or the calendar scrolls up to it.
  const [scrollRequest, setScrollRequest] = useState(0);
  useEffect(() => {
    if (!scrollRequest) return;
    cardRef.current?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  }, [scrollRequest]);

  // Another page, or a card: a new entry in the browser's history.
  function go(next: Page, card: Open = null) {
    window.history.pushState(null, "", viewUrl(next, card));
    moved.current = true;
    if (card) setScrollRequest((n) => n + 1);
    else window.scrollTo({ top: 0 });
  }
  // From the search, the card changes with the typing: no history entries.
  function setOpen(card: Open) {
    window.history.replaceState(null, "", viewUrl("jobs", card));
  }
  function back() {
    if (query) {
      setQuery("");
      setOpen(null);
    } else if (moved.current) window.history.back();
    else go("jobs");
  }

  // Typing in the search opens the best match: the only job found, or the
  // only contact when no job matches.
  function search(value: string) {
    setQuery(value);
    const result = quickSearch(value, data.jobs, data.contacts);
    if (!value.trim()) setOpen(null);
    else if (result.jobs.length && !(open?.type === "job" && result.jobs.some((j) => j.id === open.id))) setOpen({ type: "job", id: result.jobs[0].id });
    else if (!result.jobs.length && result.contacts.length) setOpen({ type: "contact", id: result.contacts[0].id });
    else if (!result.jobs.length) setOpen(null);
  }

  function removeJob(id: string, company: string) {
    startTransition(async () => {
      const snapshot = await deleteJob(id);
      setQuery("");
      setOpen(null);
      if (snapshot) setToast({ text: `המשרה ב${company} נמחקה`, undo: () => startTransition(() => restoreJob(snapshot)) });
    });
  }

  const hits = [
    ...found.contacts.map((c) => ({ key: `c${c.id}`, open: { type: "contact" as const, id: c.id }, title: c.name, sub: c.org || "איש קשר" })),
    ...found.jobs.map((j) => ({ key: `j${j.id}`, open: { type: "job" as const, id: j.id }, title: j.company, sub: j.role })),
  ];
  const attention = attentionItems(data.jobs, today);
  const urgent = attention.filter((i) => i.urgent).length;
  const openJobById = (id: string) => go("jobs", { type: "job", id });
  const editItem = (kind: ItemKind, id: string | null) => setItemForm({ kind, id });
  const contactDeleted = (name: string) => setToast({ text: `איש הקשר ”${name.trim()}” נמחק בהצלחה` });
  const itemData =
    itemForm?.id == null
      ? null
      : (itemForm.kind === "answer" ? data.answers : itemForm.kind === "cv" ? data.cvs : data.contacts).find((x) => x.id === itemForm.id) ?? null;

  return (
    <>
      {account.isGuest && (
        <p className="band guest-bar">
          חשבון דמו עם משרות לדוגמה: אפשר לנסות הכול.
        </p>
      )}
      <header className="band top">
        <div className="wrap">
          <h1><Logo /> RoleCall</h1>
          <Slide as="nav" className="nav" aria-label="עמודים">
            {NAV.map((n) => (
              <a
                key={n.page}
                href={viewUrl(n.page)}
                aria-current={page === n.page && !(n.page === "jobs" && open) ? "page" : undefined}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                  e.preventDefault();
                  if (n.page === "jobs") setQuery("");
                  go(n.page);
                }}
              >
                <Icon name={n.icon} />
                <span className="long">{n.label}</span>
                <span className="short">{n.short ?? n.label}</span>
                {n.page === "week" && urgent > 0 && <b className="count" aria-label={`${urgent} דורשים טיפול`}>{urgent}</b>}
              </a>
            ))}
          </Slide>
          <div className="acts">
            <Bell userId={account.id} items={attention} openJob={openJobById} />
            <AppBadge count={urgent} />
            <A11yButton />
            <span className="wide-only">
              <AccountButton account={account} onBackup={() => setBackupOpen(true)} onAccount={() => setAccountOpen(true)} />
            </span>
            <AppMenu
              account={account}
              onBackup={() => setBackupOpen(true)}
              onAccount={() => setAccountOpen(true)}
              onFeedback={() => setFeedbackOpen(true)}
              onDelete={() => setDeleteOpen(true)}
            />
          </div>
        </div>
      </header>

      {page === "jobs" && (
        <>
          <section className="band call" aria-labelledby="call-title">
            <div className="wrap">
              <h2 id="call-title">כל המשרות שלי. <span className="hl">מוצאים ברגע</span></h2>
              <p className="s">חיפוש לפי חברה, שם או כמה ספרות מהמספר.<span className="kbd-hint"> קיצור: <kbd>/</kbd></span></p>
              <div className="sbox">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                <input
                  ref={searchRef}
                  type="search"
                  autoComplete="off"
                  enterKeyHint="search"
                  placeholder="חיפוש מהיר"
                  aria-label="חיפוש מהיר"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </div>

              <div className="hits">
                {query.trim() && hits.length === 0 && (
                  <>
                    <span className="warn">לא נמצאה משרה. אולי זו הגשה שלא נרשמה?</span>
                    <button
                      className="btn"
                      onClick={() => setJobForm({ id: null, preset: phoneDigits(query).length >= 6 ? { phone: query.trim() } : { company: query.trim() } })}
                    >
                      להוסיף &quot;{query.trim()}&quot;
                    </button>
                  </>
                )}
                {hits.length > 1 &&
                  hits.map((h) => (
                    <button key={h.key} className="btn" aria-pressed={open?.type === h.open.type && open.id === h.open.id} onClick={() => setOpen(h.open)}>
                      <b>{h.title}</b> {h.sub}
                    </button>
                  ))}
              </div>

            </div>
          </section>

          <main className="band">
            <div className="wrap" ref={cardRef}>
              {(openJob || openContact) && (
                <button className="btn gh back" onClick={back}>→ {query ? "לנקות את החיפוש" : "חזרה"}</button>
              )}
              {openJob ? (
                <JobCard
                  key={openJob.id}
                  job={openJob}
                  cv={data.cvs.find((c) => c.name === openJob.cvName)}
                  today={today}
                  ai={ai}
                  onEdit={() => setJobForm({ id: openJob.id })}
                  onAddCv={() => go("cv")}
                  onInterview={() => setInterview({ jobId: openJob.id })}
                  onDelete={() => removeJob(openJob.id, openJob.company)}
                  onClose={back}
                />
              ) : openContact ? (
                <article className="card">
                  <div className="head">
                    <div>
                      <h2>{openContact.name}</h2>
                      <div className="role">{[openContact.org, openContact.kind].filter(Boolean).join(" · ")}</div>
                    </div>
                  </div>
                  <dl className="facts">
                    {openContact.phone && <div><dt>טלפון</dt><dd><a href={`tel:${openContact.phone}`} dir="ltr">{openContact.phone}</a></dd></div>}
                    {openContact.email && <div><dt>מייל</dt><dd><span dir="ltr">{openContact.email}</span></dd></div>}
                    <div><dt>משרות ממנו/ה</dt><dd>{jobsOfContact(openContact, data.jobs).length}</dd></div>
                  </dl>
                  {openContact.notes && <div className="blk"><h4>הערות</h4><p>{openContact.notes}</p></div>}
                  <div className="blk sp">
                    <h4>המשרות</h4>
                    {jobsOfContact(openContact, data.jobs).map((j) => (
                      <button key={j.id} className="row" onClick={() => openJobById(j.id)}>
                        <div><div className="co">{j.company}</div><div className="ro">{j.role}</div></div>
                        <StatusPill status={j.status} />
                      </button>
                    ))}
                    {jobsOfContact(openContact, data.jobs).length === 0 && <p className="warn">אין משרות מקושרות. אולי זו משרה חדשה שהוא/היא מציע/ה?</p>}
                  </div>
                  <div className="acts">
                    <button
                      className="btn pri"
                      onClick={() =>
                        setJobForm({
                          id: null,
                          preset: {
                            contactName: openContact.name,
                            phone: openContact.phone,
                            email: openContact.email,
                            source: openContact.kind === "חברת השמה" ? "חברת השמה" : "",
                          },
                        })
                      }
                    >
                      <Icon name="plus" /> משרה חדשה ממנו/ה
                    </button>
                    <button className="btn" onClick={() => editItem("contact", openContact.id)}>עריכה</button>
                    <button className="btn gh" onClick={back}>סגירה</button>
                  </div>
                </article>
              ) : (
                <JobList jobs={data.jobs} today={today} openJob={openJobById} addJob={() => setJobForm({ id: null })} />
              )}
              {/* For the middle of a call, so only with a job or a contact
                  open, not under the list. */}
              {(openJob || openContact) && (
                <ReadyAnswers
                  answers={splitAnswers(data.answers).ready}
                  editAnswer={(id) => editItem("answer", id)}
                  notify={(text, undo) => setToast({ text, undo })}
                />
              )}
            </div>
          </main>
        </>
      )}

      {page === "week" && (
        <main className="band">
          <div className="wrap grid2">
            <div className="stack">
              {/* The calendar first, then what's waiting. */}
              <section className="box"><WeekCalendar data={data} today={today} openJob={openJobById} /></section>
              <Attention data={data} today={today} openJob={openJobById} notify={(text, undo) => setToast({ text, undo })} />
            </div>
            <aside className="stack">
              <WeeklyGoal key={data.weeklyGoal} data={data} today={today} />
              <Numbers data={data} />
            </aside>
          </div>
        </main>
      )}

      {page === "cv" && (
        <main className="band"><div className="wrap"><Cvs data={data} editItem={editItem} /></div></main>
      )}

      {page === "prep" && (
        <main className="band">
          <div className="wrap stack">
            <div className="iv-starts">
              <section className="box iv-start">
                <InterviewerFace />
                <div>
                  <h3>ראיון לתרגול</h3>
                  <p>שיחה עם מראיין למשרה שבוחרים, ומשוב בסוף.</p>
                </div>
                <button className="btn pri" onClick={() => setInterview({ jobId: null })}>להתחיל</button>
              </section>
              <section className="box iv-start">
                <span className="pile" aria-hidden="true"><i /><i /><i>?</i></span>
                <div>
                  <h3>תרגול שאלות</h3>
                  <p>כרטיסיות עם רמז ותשובה. בוחרים מה לתרגל.</p>
                </div>
                <button className="btn pri" onClick={() => setPracticing(true)}>לתרגל</button>
              </section>
            </div>
            <PracticeQuestions data={data} editItem={editItem} notify={(text, undo) => setToast({ text, undo })} />
            <PastInterviews interviews={data.interviews} />
            <section className="box"><Answers data={data} editItem={editItem} notify={(text, undo) => setToast({ text, undo })} /></section>
            <section className="box"><Lessons data={data} openJob={openJobById} /></section>
          </div>
        </main>
      )}

      {page === "contacts" && (
        <main className="band"><div className="wrap"><Contacts data={data} today={today} openJob={openJobById} editItem={editItem} onDeleted={contactDeleted} /></div></main>
      )}

      <footer className="band">
        <div className="wrap">
          <p>הכול נשמר אוטומטית בחשבון שלך ומסתנכרן בין המחשב לטלפון. טיפ: אחרי כל שיחה לכתוב סיכום קצר בציר הזמן של המשרה. הוא יחכה לך בשיחה הבאה.</p>
          <p className="foot-links">
            <button className="link" onClick={() => setFeedbackOpen(true)}>מצאתם תקלה או רוצים לתת משוב? כתבו לי</button>
          </p>
          {/* The usual line at the very bottom of a site. The year is Israel's today. */}
          <p className="copy">© {today.slice(0, 4)} נטע כנרי. כל הזכויות שמורות.</p>
        </div>
      </footer>

      {jobForm && (
        <JobForm
          job={jobForm.id ? data.jobs.find((j) => j.id === jobForm.id) ?? null : null}
          preset={jobForm.preset}
          toDescription={jobForm.toDescription}
          today={today}
          cvs={data.cvs}
          contacts={data.contacts}
          onClose={() => setJobForm(null)}
          onSaved={(id) => {
            setJobForm(null);
            if (!jobForm.toDescription) go("jobs", { type: "job", id });
          }}
        />
      )}
      {itemForm && (
        <ItemForm kind={itemForm.kind} item={itemData} onClose={() => setItemForm(null)}
          onDeleted={(kind, name) => { if (kind === "contact") contactDeleted(name); }} />
      )}
      {interview && (
        <Interview
          jobs={data.jobs}
          jobId={interview.jobId}
          addDescription={(id) => setJobForm({ id, toDescription: true })}
          onClose={() => setInterview(null)}
        />
      )}
      {practicing && <Practice answers={data.answers} interviews={data.interviews} onClose={() => setPracticing(false)} />}
      {backupOpen && <BackupDialog data={data} onClose={() => setBackupOpen(false)} />}
      {accountOpen && <AccountDialog account={account} onClose={() => setAccountOpen(false)} />}
      {feedbackOpen && <FeedbackDialog onClose={() => setFeedbackOpen(false)} />}
      {deleteOpen && <DeleteAccountDialog isAdmin={account.isAdmin} onClose={() => setDeleteOpen(false)} />}
      <ActivityPing />
      <Assistant userId={account.id} jobs={data.jobs} firstName={account.isGuest ? "" : firstName(account.name)} greet={greet} />

      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          {toast.undo && (
            <button className="btn" onClick={() => { toast.undo?.(); setToast(null); }}>ביטול</button>
          )}
        </div>
      )}
    </>
  );
}
