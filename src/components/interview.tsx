"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useMemo, useState, useTransition } from "react";
import { deleteInterview } from "@/app/actions";
import { dayOfMonth, shortMonth } from "@/lib/dates";
import { DONT_KNOW, exchanges, INTERVIEW_KINDS, KIND_VALUES, levelLabel, QUESTIONS, type Feedback, type InterviewKind, type Lang, type Turn } from "@/lib/interview";
import { postJson } from "@/lib/post-json";
import { isClosed } from "@/lib/statuses";
import type { InterviewView, JobView } from "@/lib/types";
import type { AnswerLevel } from "@/generated/prisma/enums";
import { ChatPanel, READ_TO_TYPING, Seen, Typing } from "@/components/chat-panel";
import { InterviewerFace } from "@/components/interviewer-face";
import { Slide } from "@/components/slide";
import { Icon } from "@/components/ui";

// The practice interview, in the same chat window as the assistant
// (chat-panel.tsx): choosing what to practice, the conversation, and the
// feedback. On a computer it takes the whole screen. The
// conversation is kept only here, until the feedback is saved by the server
// (src/app/api/interview).

// After an answer is sent: "נשלח", then "נקרא", then the dots, then the next
// question. The question waits for the dots to show, so the order always holds.
type Reply = "sent" | "read" | "typing";
const SENT_TO_READ = 700;
const MIN_TYPING = 600;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

type Stage = "setup" | "chat" | "grading" | "done";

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
  const [reply, setReply] = useState<Reply>("sent");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const answered = exchanges(turns).length;
  const asked = Math.ceil(turns.length / 2);

  async function ask(history: Turn[]) {
    setTurns(history);
    setStage("chat");
    setError("");
    setBusy(true);
    const first = history.length === 0; // nothing to read yet
    setReply(first ? "typing" : "sent");
    const read = setTimeout(() => setReply("read"), first ? 0 : SENT_TO_READ);
    const typing = setTimeout(() => setReply("typing"), first ? 0 : SENT_TO_READ + READ_TO_TYPING);
    try {
      const [{ text }] = await Promise.all([
        postJson("/api/interview", { jobId: jobId || null, kind, lang, turns: history }),
        pause(first ? 0 : SENT_TO_READ + READ_TO_TYPING + MIN_TYPING),
      ]);
      setTurns([...history, { role: "interviewer", text }]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      clearTimeout(read);
      clearTimeout(typing);
      setBusy(false);
    }
  }

  async function grade(history: Turn[]) {
    setTurns(history);
    setStage("grading");
    setError("");
    try {
      const result = await postJson("/api/interview/feedback", { jobId: jobId || null, kind, lang, turns: history });
      setFeedback(result.feedback);
      setStage("done"); // the page gets the new questions on leaving, see leave()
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

  // The page is refreshed only now, not when the feedback arrives: when a new
  // version of the site went up meanwhile, a refresh loads the whole page
  // again, and the feedback closed by itself a second later (24.12.2026).
  // RefreshWhenStale waits for the same reason.
  function leave() {
    onClose();
    if (stage !== "setup") router.refresh();
  }
  // Leaving in the middle loses the conversation, so it asks first.
  function close() {
    if (stage === "setup" || stage === "done" || answered === 0 || window.confirm("לצאת בלי משוב? השיחה לא תישמר.")) leave();
  }
  // Esc closes it, unless the job's form is open over it.
  const onEscape = useEffectEvent(() => { if (!document.querySelector("dialog[open]")) close(); });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onEscape();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const watch = useMemo(() => ({ stage, turns, busy, reply, error }), [stage, turns, busy, reply, error]);
  const locked = busy || !!error;

  return (
    <ChatPanel
      open
      id="interview"
      label="ראיון לתרגול"
      className="iv"
      avatar={<InterviewerFace />}
      status={
        <>
          <b>{job ? job.company : "ראיון כללי"}</b>
          {stage === "chat" && ` · ${busy && reply === "typing" ? "מקליד…" : `שאלה ${asked} מתוך ${QUESTIONS}`}`}
          {stage === "done" && " · משוב"}
        </>
      }
      onClose={close}
      watch={watch}
      above={stage === "chat" && (
        <div className="iv-acts">
          <button className="btn sm" disabled={locked} onClick={() => answer(DONT_KNOW[lang])}>לא יודע/ת, לשאלה הבאה</button>
          {answered > 0 && <button className="btn sm" disabled={busy} onClick={() => grade(turns)}>סיום ומשוב</button>}
        </div>
      )}
      compose={stage === "chat" ? { placeholder: "התשובה שלי", value: draft, max: 5000, disabled: locked, onChange: setDraft, onSend: () => answer(draft) } : null}
    >
      {stage === "setup" && (
        <div className="iv-setup">
          <h2>ראיון לתרגול</h2>
          <p>{QUESTIONS} שאלות, אחת בכל פעם. המראיין ירמוז אם התשובה בכיוון, והמשוב המלא מגיע בסוף.</p>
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
              {t.role === "me" && i >= turns.length - 2 && <Seen read={i < turns.length - 1 || (busy && reply !== "sent")} sent={busy} />}
            </div>
          ))}
          {busy && reply === "typing" && <Typing label="המראיין מקליד" />}
          {error && <Retry text={error} onRetry={() => ask(turns)} />}
        </>
      )}

      {stage === "grading" && (
        <div className="iv-wait" role="status">
          {error ? <Retry text={error} onRetry={() => grade(turns)} /> : (
            <>
              <Typing label="המשוב נכתב" />
              <p>הראיון נגמר. המשוב נכתב עכשיו, זה יכול לקחת דקה.</p>
            </>
          )}
        </div>
      )}

      {stage === "done" && feedback && (
        <div className="iv-done">
          <h2>המשוב על הראיון</h2>
          <FeedbackView feedback={feedback} />
          <p className="warn">השאלות נוספו ל&quot;שאלות מהראיונות&quot; בעמוד &quot;הכנה לראיון&quot;, ואפשר לתרגל אותן שם בכרטיסיות.</p>
          <button className="btn pri" onClick={close}>סיום</button>
        </div>
      )}
    </ChatPanel>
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

// "ראיונות קודמים" on the "הכנה לראיון" page: the last two, and a button for
// the rest. A tap opens the whole feedback.
const FEW = 2;

export function PastInterviews({ interviews }: { interviews: InterviewView[] }) {
  const [all, setAll] = useState(false);
  const [pending, startTransition] = useTransition();
  if (interviews.length === 0) return null;
  return (
    <section>
      <h3 className="prep-h">ראיונות קודמים</h3>
      <div className="past">
        {(all ? interviews : interviews.slice(0, FEW)).map((v) => {
          const { questions } = v.feedback;
          const known = questions.filter((q) => q.level === "KNOWN").length;
          return (
            <details key={v.id} className="past-iv">
              <summary>
                <span className="date"><b>{dayOfMonth(v.day)}</b> {shortMonth(v.day)}</span>
                <span className="what">
                  <b>{v.company || "ראיון כללי"}</b>
                  <span>{INTERVIEW_KINDS[v.kind].label}</span>
                  <span>ידעתי {known} מתוך {questions.length}</span>
                </span>
                <Icon name="chevron" />
              </summary>
              <FeedbackView feedback={v.feedback} />
              <button
                className="ib del"
                aria-label="מחיקת הראיון"
                title="מחיקה"
                disabled={pending}
                onClick={() => { if (window.confirm("למחוק את המשוב של הראיון הזה? השאלות יישארו ברשימה.")) startTransition(() => deleteInterview(v.id)); }}
              >
                <Icon name="trash" />
              </button>
            </details>
          );
        })}
      </div>
      {interviews.length > FEW && <button className="btn gh more-b" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "להציג פחות" : `לכל ${interviews.length} הראיונות`}</button>}
    </section>
  );
}
