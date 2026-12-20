"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { deleteJob, restoreJob } from "@/app/actions";
import type { Day } from "@/lib/dates";
import { jobsOfContact, phoneDigits, quickSearch } from "@/lib/search";
import type { JobInputFields, TrackerData } from "@/lib/types";
import { SignOutButton } from "@/components/auth-buttons";
import { BackupDialog } from "@/components/backup-dialog";
import { CheatCard } from "@/components/cheat-card";
import { ItemForm, type ItemKind } from "@/components/item-form";
import { JobForm } from "@/components/job-form";
import { JobList } from "@/components/job-list";
import { Logo } from "@/components/logo";
import { SidePanel } from "@/components/side-panel";
import { Toolbox } from "@/components/toolbox";
import { Icon, StatusPill } from "@/components/ui";
import { useAiStream } from "@/components/use-ai-stream";

// The signed-in home page. The data comes from the server (src/lib/data.ts);
// every change goes through a Server Action (src/app/actions.ts), after which
// the server sends the page again with fresh data.

type Open = { type: "job"; id: string } | { type: "contact"; id: string } | null;
type JobFormState = { id: string | null; preset?: Partial<JobInputFields> } | null;

export function Tracker({ data, today }: { data: TrackerData; today: Day }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Open>(null);
  const [answerOpen, setAnswerOpen] = useState<string | null>(null);
  const [jobForm, setJobForm] = useState<JobFormState>(null);
  const [itemForm, setItemForm] = useState<{ kind: ItemKind; id: string | null } | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);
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
        searchRef.current?.focus();
        searchRef.current?.select();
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

  function show(next: Open, scroll = true) {
    setOpen(next);
    if (scroll) setScrollRequest((n) => n + 1);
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
      setOpen(null);
      if (snapshot) setToast({ text: `המשרה ב${company} נמחקה`, undo: () => startTransition(() => restoreJob(snapshot)) });
    });
  }

  const hits = [
    ...found.contacts.map((c) => ({ key: `c${c.id}`, open: { type: "contact" as const, id: c.id }, title: c.name, sub: c.org || "איש קשר" })),
    ...found.jobs.map((j) => ({ key: `j${j.id}`, open: { type: "job" as const, id: j.id }, title: j.company, sub: j.role })),
  ];
  const answer = data.answers.find((a) => a.id === answerOpen);
  const itemData =
    itemForm?.id == null
      ? null
      : (itemForm.kind === "answer" ? data.answers : itemForm.kind === "cv" ? data.cvs : data.contacts).find((x) => x.id === itemForm.id) ?? null;

  return (
    <>
      <header className="band top">
        <div className="wrap">
          <h1><Logo /> המשרות שלי</h1>
          <div className="acts">
            <button className="btn pri" onClick={() => setJobForm({ id: null })}><Icon name="plus" /> משרה חדשה</button>
            <button className="btn" onClick={() => setBackupOpen(true)}>ייצוא לאקסל</button>
            <SignOutButton />
          </div>
        </div>
      </header>

      <section className="band call" aria-labelledby="call-title">
        <div className="wrap">
          <span className="badge"><Icon name="phone" /> שליפה מהירה</span>
          <h2 id="call-title">מתקשרים אלייך? <span className="hl">תדעי מי זה</span></h2>
          <p className="s">להקליד שם חברה, שם המגייס/ת או כמה ספרות מהטלפון שמופיע על המסך, ודף השליפה יופיע מיד.<span className="kbd-hint"> קיצור: <kbd>/</kbd></span></p>
          <div className="sbox">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input
              ref={searchRef}
              type="search"
              autoComplete="off"
              enterKeyHint="search"
              placeholder="למשל: וויקס, דנה, 0541234…"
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
                <button key={h.key} className="btn" aria-pressed={open?.type === h.open.type && open.id === h.open.id} onClick={() => show(h.open, false)}>
                  <b>{h.title}</b> {h.sub}
                </button>
              ))}
          </div>

          {data.answers.length > 0 && (
            <div className="qa">
              <span className="lbl">תשובות מוכנות:</span>
              {data.answers.map((a) => (
                <button key={a.id} className="btn" aria-pressed={answerOpen === a.id} onClick={() => setAnswerOpen(answerOpen === a.id ? null : a.id)}>
                  {a.question}
                </button>
              ))}
            </div>
          )}
          {answer && <div className="qa-out">{answer.answer || "עוד לא נכתבה תשובה. אפשר לכתוב אותה בארגז הכלים למטה."}</div>}

          <div ref={cardRef}>
            {openJob && (
              <CheatCard
                key={openJob.id}
                job={openJob}
                cv={data.cvs.find((c) => c.name === openJob.cvName)}
                today={today}
                ai={ai}
                onEdit={() => setJobForm({ id: openJob.id })}
                onDelete={() => removeJob(openJob.id, openJob.company)}
                onClose={() => setOpen(null)}
              />
            )}
            {openContact && (
              <article className="card">
                <div className="head">
                  <div>
                    <h2>{openContact.name}</h2>
                    <div className="role">{[openContact.org, openContact.kind].filter(Boolean).join(" · ")}</div>
                  </div>
                </div>
                <div className="facts">
                  {openContact.phone && <div><span>טלפון</span><b><a href={`tel:${openContact.phone}`} dir="ltr">{openContact.phone}</a></b></div>}
                  {openContact.email && <div><span>מייל</span><b dir="ltr">{openContact.email}</b></div>}
                  <div><span>משרות ממנו/ה</span><b>{jobsOfContact(openContact, data.jobs).length}</b></div>
                </div>
                {openContact.notes && <div className="blk"><h4>הערות</h4><p>{openContact.notes}</p></div>}
                <div className="blk sp">
                  <h4>המשרות</h4>
                  {jobsOfContact(openContact, data.jobs).map((j) => (
                    <button key={j.id} className="row" onClick={() => show({ type: "job", id: j.id })}>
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
                  <button className="btn" onClick={() => setItemForm({ kind: "contact", id: openContact.id })}>עריכה</button>
                  <button className="btn gh" onClick={() => setOpen(null)}>סגירה</button>
                </div>
              </article>
            )}
          </div>
        </div>
      </section>

      <main className="band">
        <div className="wrap grid2">
          <JobList jobs={data.jobs} today={today} openJob={(id) => show({ type: "job", id })} addJob={() => setJobForm({ id: null })} />
          <SidePanel key={data.weeklyGoal} data={data} today={today} openJob={(id) => show({ type: "job", id })} />
        </div>
      </main>

      <Toolbox data={data} today={today} openJob={(id) => show({ type: "job", id })} editItem={(kind, id) => setItemForm({ kind, id })} />

      <footer className="band">
        <div className="wrap">
          הכול נשמר אוטומטית בחשבון שלך ומסתנכרן בין המחשב לטלפון. טיפ: אחרי כל שיחה לכתוב סיכום קצר בציר הזמן של המשרה. הוא יחכה לך בשיחה הבאה.
        </div>
      </footer>

      {jobForm && (
        <JobForm
          job={jobForm.id ? data.jobs.find((j) => j.id === jobForm.id) ?? null : null}
          preset={jobForm.preset}
          today={today}
          cvs={data.cvs}
          contacts={data.contacts}
          onClose={() => setJobForm(null)}
          onSaved={(id) => {
            setJobForm(null);
            show({ type: "job", id });
          }}
        />
      )}
      {itemForm && <ItemForm kind={itemForm.kind} item={itemData} onClose={() => setItemForm(null)} />}
      {backupOpen && <BackupDialog data={data} onClose={() => setBackupOpen(false)} />}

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
