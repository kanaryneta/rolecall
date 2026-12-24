"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { deleteInterview } from "@/app/actions";
import { shortDay } from "@/lib/dates";
import { DONT_KNOW, exchanges, INTERVIEW_KINDS, KIND_VALUES, levelLabel, QUESTIONS, type Feedback, type InterviewKind, type Lang, type Turn } from "@/lib/interview";
import { isClosed } from "@/lib/statuses";
import type { InterviewView, JobView } from "@/lib/types";
import type { AnswerLevel } from "@/generated/prisma/enums";
import { InterviewerFace } from "@/components/interviewer-face";
import { Slide } from "@/components/slide";
import { Icon } from "@/components/ui";
import { useChatFit } from "@/components/use-chat-fit";

// The practice interview, over the whole screen: choosing what to practice,
// the conversation (looks like the assistant's chat), and the feedback. The
// conversation is kept only here, until the feedback is saved by the server
// (src/app/api/interview).

type Stage = "setup" | "chat" | "grading" | "done";

async function post(path: string, body: unknown) {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const data = await response?.json().catch(() => null);
  if (!response?.ok || !data) throw new Error(data?.error ?? "אין חיבור כרגע. לנסות שוב בעוד רגע?");
  return data;
}

export function Interview({ jobs, jobId: startJob, addDescription, onClose }: {
  jobs: JobView[];
  jobId: string | null;
  addDescription: (jobId: string) => void; // opens the job's form over this window
  onClose: () => void;
}) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("setup");
  const [jobId, setJobId] = useState(startJob ?? "");
  const job = jobs.find((j) => j.id === jobId);
  const [kind, setKind] = useState<InterviewKind>(job?.status === "INTERVIEW" || job?.status === "TASK" ? "pro" : "screen");
  const [lang, setLang] = useState<Lang>("he");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  useChatFit(true, dialogRef, logRef);

  // Opened like the other windows (Modal in ui.tsx): the window itself gets
  // the focus, so a phone's keyboard waits for a tap.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.inert = true;
    dialog.showModal();
    dialog.inert = false;
    dialog.focus();
  }, []);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = stage === "chat" ? log.scrollHeight : 0;
  }, [turns, busy, error, stage]);

  const answered = exchanges(turns).length;
  const asked = Math.ceil(turns.length / 2);

  async function ask(history: Turn[]) {
    setTurns(history);
    setStage("chat");
    setError("");
    setBusy(true);
    try {
      const { text } = await post("/api/interview", { jobId: jobId || null, kind, lang, turns: history });
      setTurns([...history, { role: "interviewer", text }]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function grade(history: Turn[]) {
    setTurns(history);
    setStage("grading");
    setError("");
    try {
      const result = await post("/api/interview/feedback", { jobId: jobId || null, kind, lang, turns: history });
      setFeedback(result.feedback);
      setStage("done");
      router.refresh(); // the questions are in the list now
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function answer(text: string) {
    text = text.trim();
    if (!text || busy || turns.length % 2 === 0) return;
    setDraft("");
    const history: Turn[] = [...turns, { role: "me", text }];
    if (exchanges(history).length >= QUESTIONS) grade(history);
    else ask(history);
  }

  // Leaving in the middle loses the conversation, so it asks first.
  const mayClose = () => stage === "setup" || stage === "done" || answered === 0 || window.confirm("לצאת בלי משוב? השיחה לא תישמר.");
  const close = () => { if (mayClose()) dialogRef.current?.close(); };

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      className="asst iv"
      aria-label="ראיון לתרגול"
      onClose={onClose}
      onCancel={(e) => { if (!mayClose()) e.preventDefault(); }}
    >
      <header>
        <button className="circ" aria-label="יציאה מהראיון" title="יציאה" onClick={close}><Icon name="x" /></button>
        <div className="who">
          <span className="avatar"><InterviewerFace /></span>
          <span className="status" aria-live="polite">
            <b>{job ? job.company : "ראיון כללי"}</b>
            {stage === "chat" && ` · ${busy ? "חושב…" : `שאלה ${asked} מתוך ${QUESTIONS}`}`}
            {stage === "done" && " · משוב"}
          </span>
        </div>
        {stage === "chat" && answered > 0 ? (
          <button className="btn sm iv-end" disabled={busy} onClick={() => grade(turns)}>סיום ומשוב</button>
        ) : <span />}
      </header>

      <div className="log" ref={logRef}>
        {stage === "setup" && (
          <div className="iv-setup">
            <h2>ראיון לתרגול</h2>
            <p>{QUESTIONS} שאלות, אחת בכל פעם. המשוב מגיע בסוף, כמו בראיון אמיתי. אפשר גם לענות בדיבור, עם המיקרופון שבמקלדת הטלפון.</p>
            <div className="label">
              <label htmlFor="iv-job">לאיזו משרה</label>
              <select id="iv-job" className="input" value={jobId} onChange={(e) => setJobId(e.target.value)}>
                <option value="">ראיון כללי, בלי משרה</option>
                {jobs.filter((j) => !isClosed(j.status) || j.id === startJob).map((j) => (
                  <option key={j.id} value={j.id}>{j.company} · {j.role}</option>
                ))}
              </select>
              {job && !job.description.trim() && (
                <span className="warn" role="status">למשרה הזו אין תיאור. כדאי להוסיף את דרישות המשרה כדי לקבל שאלות מדויקות יותר.{" "}
                  <button type="button" className="link" onClick={() => addDescription(job.id)}>להוספת תיאור</button>
                </span>
              )}
            </div>
            <div className="label">
              סוג הראיון
              <Slide className="seg" role="group" aria-label="סוג הראיון">
                {KIND_VALUES.map((k) => (
                  <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{INTERVIEW_KINDS[k].label}</button>
                ))}
              </Slide>
            </div>
            <div className="label">
              שפה
              <Slide className="seg" role="group" aria-label="שפת הראיון">
                <button type="button" aria-pressed={lang === "he"} onClick={() => setLang("he")}>עברית</button>
                <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>אנגלית</button>
              </Slide>
            </div>
            <button className="btn pri" onClick={() => ask([])}>להתחיל את הראיון</button>
          </div>
        )}

        {stage === "chat" && (
          <>
            {turns.map((t, i) => (
              <div key={i} className={`turn ${t.role === "me" ? "me" : "bot"}`}>
                <div className={`msg ${t.role === "me" ? "me" : "bot"}`} dir="auto">{t.text}</div>
              </div>
            ))}
            {busy && <div className="msg bot dots" role="status" aria-label="המראיין מקליד"><span /><span /><span /></div>}
            {error && <Retry text={error} onRetry={() => ask(turns)} />}
          </>
        )}

        {stage === "grading" && (
          <div className="iv-wait" role="status">
            {error ? <Retry text={error} onRetry={() => grade(turns)} /> : (
              <>
                <div className="msg bot dots"><span /><span /><span /></div>
                <p>הראיון נגמר. המשוב נכתב עכשיו, זה יכול לקחת דקה.</p>
              </>
            )}
          </div>
        )}

        {stage === "done" && feedback && (
          <div className="iv-done">
            <h2>המשוב על הראיון</h2>
            <FeedbackView feedback={feedback} />
            <p className="warn">השאלות נוספו לרשימה בעמוד &quot;הכנה לראיון&quot;, ושם אפשר לסנן ולתרגל אותן.</p>
            <button className="btn pri" onClick={close}>סיום</button>
          </div>
        )}
      </div>

      {stage === "chat" && (
        <>
          <div className="iv-skip">
            <button className="btn sm" disabled={busy || !!error} onClick={() => answer(DONT_KNOW[lang])}>לא יודע/ת, לשאלה הבאה</button>
          </div>
          <form className="compose" onSubmit={(e) => { e.preventDefault(); answer(draft); }}>
            <button className="send" aria-label="שליחת התשובה" disabled={busy || !!error || !draft.trim()}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
            </button>
            {/* Enter makes a new line: an answer is long, and one sent by
                mistake can't be taken back. Ctrl or ⌘ with Enter sends. */}
            <textarea
              rows={1}
              value={draft}
              maxLength={5000}
              placeholder="התשובה שלי"
              aria-label="התשובה שלי"
              autoComplete="off"
              dir="auto"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  answer(draft);
                }
              }}
            />
          </form>
        </>
      )}
    </dialog>
  );
}

function Retry({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <div className="prop" role="alert">
      <div className="r">{text}</div>
      <div className="acts"><button className="btn pri sm" onClick={onRetry}>לנסות שוב</button></div>
    </div>
  );
}

export function LevelPill({ level }: { level: AnswerLevel }) {
  return <span className={`pill lv ${level.toLowerCase()}`}>{levelLabel(level)}</span>;
}

function FeedbackView({ feedback }: { feedback: Feedback }) {
  return (
    <div className="fb">
      <p>{feedback.summary}</p>
      {feedback.good.length > 0 && <><h4>מה עבד טוב</h4><ul>{feedback.good.map((g) => <li key={g}>{g}</li>)}</ul></>}
      {feedback.improve.length > 0 && <><h4>מה לשפר</h4><ul>{feedback.improve.map((g) => <li key={g}>{g}</li>)}</ul></>}
      <h4>שאלה אחר שאלה</h4>
      {feedback.questions.map((q, i) => (
        <details key={i} className="qa-item">
          <summary><span dir="auto">{q.question}</span> <LevelPill level={q.level} /></summary>
          <h5>התשובה שנתת</h5>
          <p dir="auto">{q.answer}</p>
          {q.missing && <><h5>מה היה חסר</h5><p dir="auto">{q.missing}</p></>}
          {q.better && <><h5>תשובה מוצעת</h5><p dir="auto">{q.better}</p></>}
        </details>
      ))}
      <p className="warn">התשובות המוצעות נכתבו על ידי קלוד. בשאלות מקצועיות כדאי לבדוק אותן לפני שלומדים בעל פה.</p>
    </div>
  );
}

// "ראיונות קודמים" on the "הכנה לראיון" page.
export function PastInterviews({ interviews }: { interviews: InterviewView[] }) {
  const [pending, startTransition] = useTransition();
  if (interviews.length === 0) return null;
  return (
    <section className="box">
      <div className="ph"><h3>ראיונות קודמים</h3></div>
      {interviews.map((v) => (
        <details key={v.id} className="qa-item">
          <summary>{v.company || "ראיון כללי"} · {INTERVIEW_KINDS[v.kind].label} <span className="warn">{shortDay(v.day)}</span></summary>
          <FeedbackView feedback={v.feedback} />
          <div className="acts">
            <button
              className="ib del"
              aria-label="מחיקת הראיון"
              title="מחיקה"
              disabled={pending}
              onClick={() => { if (window.confirm("למחוק את המשוב של הראיון הזה? השאלות יישארו ברשימה.")) startTransition(() => deleteInterview(v.id)); }}
            >
              <Icon name="trash" />
            </button>
          </div>
        </details>
      ))}
    </section>
  );
}
