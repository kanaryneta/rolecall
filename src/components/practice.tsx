"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import type { AnswerLevel } from "@/generated/prisma/enums";
import { splitAnswers } from "@/lib/answers";
import { shortDay } from "@/lib/dates";
import { INTERVIEW_KINDS } from "@/lib/interview";
import { postJson } from "@/lib/post-json";
import { answersOf, countOf, isNew, makeRound, marked, missed, mixed, NEW_QUESTIONS, ROUND, shuffle, spread, topicsOf, undone, unique, weakOnes, type Round } from "@/lib/practice";
import type { AnswerView, InterviewView } from "@/lib/types";
import { Icon } from "@/components/ui";

// "תרגול שאלות", over the whole screen: choosing what to practice, and then
// one card at a time. A tap turns it to the answer; a swipe to the right is
// "ידעתי", to the left "לא ידעתי". Every mark is saved at once; the page under
// it gets the new marks on leaving.

type Stage = "home" | "interviews" | "topics" | "writing" | "round";

export function Practice({ answers: saved, interviews, onClose }: { answers: AnswerView[]; interviews: InterviewView[]; onClose: () => void }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [stage, setStage] = useState<Stage>("home");
  const [round, setRound] = useState<Round>(() => makeRound([]));
  const [added, setAdded] = useState<AnswerView[]>([]);
  const [levels, setLevels] = useState<Record<string, AnswerLevel | null>>({});
  const [error, setError] = useState("");
  const [unsaved, setUnsaved] = useState(false);
  // One after the other, so a mark and its "back" arrive in order.
  const saving = useRef<Promise<unknown>>(Promise.resolve());

  const answers = unique([...saved, ...added]).map((a) => (a.id in levels ? { ...a, level: levels[a.id] } : a));
  const { practice } = splitAnswers(answers);
  const weak = weakOnes(answers);
  const mine = Math.min(ROUND - NEW_QUESTIONS, answers.filter((a) => !isNew(a) && a.answer).length);
  const asked = interviews.map((v) => ({ v, questions: answersOf(v, answers) })).filter((x) => x.questions.length > 0);

  useEffect(() => {
    const el = dialog.current;
    if (!el || el.open) return;
    // The window gets the focus, not its first button (as in ui.tsx's Modal).
    el.inert = true;
    el.showModal();
    el.inert = false;
    el.focus();
  }, []);

  function leave() {
    onClose();
    if (added.length || Object.keys(levels).length) void saving.current.finally(() => router.refresh());
  }

  function begin(ids: string[], rest?: string[]) {
    setRound(makeRound(ids, rest));
    setError("");
    setStage("round");
  }
  const practise = (list: AnswerView[]) => begin(spread(shuffle(list)).map((a) => a.id));

  async function practiseAll() {
    if (answers.filter(isNew).length >= NEW_QUESTIONS) return begin(mixed(answers).map((a) => a.id));
    setError("");
    setStage("writing");
    try {
      const { answers: written } = (await postJson("/api/practice/new")) as { answers: AnswerView[] };
      setAdded((list) => [...list, ...written]);
      begin(mixed([...answers, ...written]).map((a) => a.id));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function save(id: string, level: AnswerLevel | null) {
    setLevels((all) => ({ ...all, [id]: level }));
    const send = () => postJson("/api/practice/mark", { id, level });
    saving.current = saving.current.then(() => send().catch(send)).then(() => setUnsaved(false), () => setUnsaved(true));
  }

  const byId = new Map(answers.map((a) => [a.id, a]));

  return (
    <dialog
      ref={dialog}
      id="practice"
      className="practice"
      aria-label="תרגול שאלות"
      tabIndex={-1}
      onCancel={(e) => { e.preventDefault(); leave(); }}
    >
      {stage === "round" && round.at < round.cards.length ? (
        <Cards
          round={round}
          card={byId.get(round.cards[round.at])!}
          next={byId.get(round.cards[round.at + 1])}
          onClose={leave}
          onMark={(id, level) => save(id, level)}
          onNext={(before, level) => setRound(marked(round, before, level))}
          onBack={() => {
            save(round.cards[round.at - 1], round.log[round.at - 1].before);
            setRound(undone(round));
          }}
        />
      ) : stage === "round" ? (
        <>
          <Top left={<Back onClick={() => { save(round.cards[round.at - 1], round.log[round.at - 1].before); setRound(undone(round)); }} />} onClose={leave} title="סוף הסיבוב" done={1} />
          <End round={round} again={() => begin(shuffle(missed(round)), round.rest)} next={() => begin(round.rest)} home={() => setStage("home")} onClose={leave} />
        </>
      ) : stage === "writing" ? (
        <>
          <Top onClose={leave} />
          <div className="pr-end" role="status">
            {error ? (
              <>
                <h2>השאלות החדשות לא נכתבו</h2>
                <p>{error}</p>
                <button className="btn pri" onClick={practiseAll}>לנסות שוב</button>
                {mine > 0 && <button className="btn" onClick={() => begin(mixed(answers).map((a) => a.id))}>לתרגל בלי שאלות חדשות</button>}
                <button className="btn gh" onClick={() => setStage("home")}>לבחור תרגול אחר</button>
              </>
            ) : (
              <>
                <h2>{NEW_QUESTIONS} שאלות חדשות בדרך</h2>
                <p>קלוד כותב אותן עכשיו. זה יכול לקחת חצי דקה.</p>
              </>
            )}
          </div>
        </>
      ) : stage === "home" ? (
        <>
          <Top onClose={leave} />
          <div className="pr-pick">
            <h2>מה לתרגל?</h2>
            <Option title="מה שלא ידעתי" text={weak.length ? countOf(weak.length) : "אין כרגע שאלות כאלה"} disabled={!weak.length} onClick={() => practise(weak)} />
            <Option title="שאלות מראיון קודם" text={asked.length ? "ראיון אחד, כמה או כולם" : "אחרי הראיון הראשון לתרגול"} disabled={!asked.length} onClick={() => setStage("interviews")} />
            <Option title="לפי נושא" text={practice.length ? "נושא אחד, כמה או כולם" : "אחרי הראיון הראשון לתרגול"} disabled={!practice.length} onClick={() => setStage("topics")} />
            <Option title="הכול מעורבב" text={mine ? `${countOf(mine)} שלי ו-${NEW_QUESTIONS} חדשות` : `${NEW_QUESTIONS} שאלות חדשות`} onClick={practiseAll} />
          </div>
        </>
      ) : (
        <Choose
          key={stage}
          title={stage === "topics" ? "אילו נושאים?" : "אילו ראיונות?"}
          none={stage === "topics" ? "לסמן לפחות נושא אחד" : "לסמן לפחות ראיון אחד"}
          items={
            stage === "topics"
              ? topicsOf(practice).map((t) => ({ id: t.name, title: t.name || "בלי נושא", text: countOf(t.questions.length), questions: t.questions }))
              : asked.map(({ v, questions }) => ({ id: v.id, title: v.company || "ראיון כללי", text: `${INTERVIEW_KINDS[v.kind].label}, ${shortDay(v.day)}`, questions }))
          }
          onBack={() => setStage("home")}
          onStart={practise}
        />
      )}
      {unsaved && <p className="pr-unsaved" role="alert">הסימון האחרון לא נשמר. כדאי לבדוק את החיבור.</p>}
    </dialog>
  );
}

// ---------- choosing ----------

function Option({ title, text, disabled, onClick }: { title: string; text: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button className="pr-opt" disabled={disabled} onClick={onClick}>
      <span><b>{title}</b><small>{text}</small></span>
      <Icon name="chevron" />
    </button>
  );
}

type Item = { id: string; title: string; text: string; questions: AnswerView[] };

function Choose({ title, none, items, onBack, onStart }: { title: string; none: string; items: Item[]; onBack: () => void; onStart: (questions: AnswerView[]) => void }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const questions = unique(items.filter((i) => chosen.includes(i.id)).flatMap((i) => i.questions));
  const all = chosen.length === items.length;
  return (
    <>
      <div className="pr-top">
        <button className="pr-circ fwd" aria-label="חזרה" onClick={onBack}><Icon name="chevron" /></button>
      </div>
      <div className="pr-pick">
        <h2>{title}</h2>
        <label className="pr-all">
          <input type="checkbox" checked={all} ref={(el) => { if (el) el.indeterminate = chosen.length > 0 && !all; }} onChange={() => setChosen(all ? [] : items.map((i) => i.id))} />
          לסמן הכול
        </label>
        {items.map((item) => (
          <label key={item.id} className="pr-opt">
            <input type="checkbox" checked={chosen.includes(item.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, item.id] : chosen.filter((id) => id !== item.id))} />
            <span><b>{item.title}</b><small>{item.text}</small></span>
          </label>
        ))}
      </div>
      <div className="pr-foot">
        <button className="btn pri" disabled={!questions.length} onClick={() => onStart(questions)}>
          {questions.length ? `להתחיל, ${countOf(questions.length)}` : none}
        </button>
      </div>
    </>
  );
}

// ---------- the cards ----------

const Back = ({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) => (
  <button className="pr-circ" aria-label="חזרה לכרטיסייה הקודמת" title="חזרה לכרטיסייה הקודמת" disabled={disabled} onClick={onClick}><Icon name="undo" /></button>
);

function Top({ onClose, title, done = 0, left }: { onClose: () => void; title?: string; done?: number; left?: ReactNode }) {
  return (
    <div className="pr-top">
      <button className="pr-circ" aria-label="סגירה" onClick={onClose}><Icon name="x" /></button>
      {title && (
        <div>
          <div className="pr-n" aria-live="polite">{title}</div>
          <div className="pr-bar" aria-hidden="true"><i style={{ width: `${done * 100}%` }} /></div>
        </div>
      )}
      {left}
    </div>
  );
}

// The order on the screen, left to right, is the way to swipe.
const MARKS = [
  { level: "UNKNOWN", label: "לא ידעתי", icon: "x" },
  { level: "HALF", label: "חלקית", icon: "wave" },
  { level: "KNOWN", label: "ידעתי", icon: "check" },
] as const;

const FAR_ENOUGH = 90; // px of a swipe that counts
type Pull = { x: number; up: number; slow: boolean };
const REST: Pull = { x: 0, up: 0, slow: false };
const pulledTo = ({ x, up }: Pull): AnswerLevel | null => (up ? "HALF" : x > 0 ? "KNOWN" : x < 0 ? "UNKNOWN" : null);

function Cards({ round, card, next, onClose, onMark, onNext, onBack }: {
  round: Round;
  card: AnswerView;
  next: AnswerView | undefined;
  onClose: () => void;
  onMark: (id: string, level: AnswerLevel) => void;
  onNext: (before: AnswerLevel | null, level: AnswerLevel) => void;
  onBack: () => void;
}) {
  const [turned, setTurned] = useState(false);
  const [hint, setHint] = useState(false);
  const [pull, setPull] = useState(REST);
  const [leaving, setLeaving] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const to = pulledTo(pull);
  const strength = Math.min(1, Math.abs(pull.up || pull.x) / 110);

  function reset() {
    setTurned(false);
    setHint(false);
    setPull(REST);
    setLeaving(false);
  }

  function turn() {
    // The side that turns away can't keep the focus.
    if (stage.current?.contains(document.activeElement)) stage.current.focus({ preventScroll: true });
    setTurned((t) => !t);
  }

  // Saved at once; the card flies away, and then comes the next one.
  function go(level: AnswerLevel) {
    if (leaving) return;
    setLeaving(true);
    const before = card.level;
    onMark(card.id, level);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const side = level === "KNOWN" ? 1 : level === "UNKNOWN" ? -1 : 0;
    const away = () => setPull({ x: side * (window.innerWidth / 2 + 420), up: side ? 0 : window.innerHeight, slow: true });
    const pulled = pull.x !== 0;
    if (still || !pulled) setPull({ x: side * 34, up: side ? 0 : 34, slow: true });
    const wait = still || pulled ? 0 : 170;
    if (!still) setTimeout(away, wait);
    setTimeout(() => { reset(); onNext(before, level); }, wait + (still ? 220 : 260));
  }

  function back() {
    if (leaving) return;
    reset();
    onBack();
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const level = { ArrowRight: "KNOWN", ArrowLeft: "UNKNOWN", ArrowUp: "HALF" }[e.key] as AnswerLevel | undefined;
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (level) { e.preventDefault(); go(level); }
    else if (e.key === " " && !(e.target as HTMLElement).closest("button")) { e.preventDefault(); turn(); }
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  function down(e: PointerEvent) {
    if (leaving || e.button !== 0 || !e.isPrimary) return;
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
  }
  function move(e: PointerEvent) {
    const from = drag.current;
    if (!from) return;
    const x = e.clientX - from.x;
    if (!from.moved && Math.abs(x) > 8 && Math.abs(x) > Math.abs(e.clientY - from.y)) {
      from.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (from.moved) setPull({ x, up: 0, slow: false });
  }
  function up(e: PointerEvent) {
    const from = drag.current;
    drag.current = null;
    if (!from) return;
    const x = e.clientX - from.x;
    if (from.moved) {
      if (e.type === "pointerup" && Math.abs(x) > FAR_ENOUGH) go(x > 0 ? "KNOWN" : "UNKNOWN");
      else setPull({ ...REST, slow: true });
    } else if (e.type === "pointerup" && Math.abs(e.clientY - from.y) < 10 && !(e.target as HTMLElement).closest("button")) turn();
  }

  const mark = MARKS.find((m) => m.level === to);
  return (
    <>
      <Top onClose={onClose} title={`${round.at + 1} מתוך ${round.cards.length}`} done={round.at / round.cards.length} left={<Back disabled={round.at === 0} onClick={back} />} />
      <div className="pr-stage" ref={stage} tabIndex={-1}>
        {next && <div className="pr-card under" key={round.at + 1} inert aria-hidden="true"><div className="pr-side" style={color(round.at + 1)}><Question card={next} /></div></div>}
        <div
          key={round.at}
          className={`pr-card${turned ? " turned" : ""}${pull.slow ? " slow" : ""}`}
          style={{ ...color(round.at), transform: pull.up ? `translateY(${-pull.up}px)` : pull.x ? `translateX(${pull.x}px) rotate(${pull.x / 22}deg)` : undefined }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <div className="pr-turn">
            <div className="pr-side" inert={turned}>
              <Question card={card} />
              {hint && <p className="pr-hint" role="status" dir="auto">{card.hint}</p>}
              <div className="pr-acts">
                {card.hint && !hint ? <button className="pr-bulb" aria-label="רמז" title="רמז" onClick={() => setHint(true)}><Bulb /></button> : <span />}
                <button className="pr-b" onClick={turn}>להראות תשובה</button>
              </div>
            </div>
            <div className="pr-side pr-rear" inert={!turned}>
              <span className="pr-topic" dir="auto">{card.question}</span>
              <div className="pr-answer" dir="auto">{card.answer || "עוד לא נכתבה תשובה. אפשר לכתוב אותה בעריכת השאלה."}</div>
              <div className="pr-acts"><button className="pr-b" onClick={turn}>חזרה לשאלה</button></div>
            </div>
          </div>
          {mark && (
            <>
              <span className={`pr-edge ${mark.level.toLowerCase()}`} style={{ opacity: strength }} />
              <span className={`pr-says ${mark.level.toLowerCase()}`} style={{ opacity: Math.min(1, strength * 1.4) }} aria-hidden="true"><Icon name={mark.icon} />{mark.label}</span>
            </>
          )}
        </div>
      </div>
      <div className="pr-marks" dir="ltr" role="group" aria-label="איך הלך">
        {MARKS.map((m) => (
          <button key={m.level} className={`${m.level.toLowerCase()}${to === m.level && strength > .4 ? " on" : ""}`} onClick={() => go(m.level)}>
            <span><Icon name={m.icon} /></span>
            {m.label}
          </button>
        ))}
      </div>
    </>
  );
}

const COLORS = 5;
const color = (n: number) => ({ "--card-bg": `var(--pr-${n % COLORS})` }) as CSSProperties;

function Question({ card }: { card: AnswerView }) {
  return (
    <>
      <span className="pr-topic">{card.topic}{isNew(card) && <small>שאלה חדשה</small>}</span>
      <p className={`pr-q${card.question.length > 90 ? " long" : ""}`} dir="auto">{card.question}</p>
    </>
  );
}

// A lit light bulb, always yellow on white: a hint.
function Bulb() {
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true">
      <circle cx="30" cy="30" r="30" fill="#fff" />
      <path d="M30 13a13 13 0 0 0-8 23.2c1.6 1.3 2.5 2.8 2.5 4.8h11c0-2 .9-3.5 2.5-4.8A13 13 0 0 0 30 13z" transform="translate(0 3.5)" fill="#ffc93c" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.6">
        <path d="M25 31a6 6 0 0 1 5-9.5" stroke="#fff" />
        <path d="M25.5 48.5h9M28 52.5h4" stroke="#0f172a" />
        <path d="M30 7v4M11.5 14.5l3 2.5M48.5 14.5l-3 2.5M7.5 30h4M52.5 30h-4" stroke="#f5a800" />
      </g>
    </svg>
  );
}

function End({ round, again, next, home, onClose }: { round: Round; again: () => void; next: () => void; home: () => void; onClose: () => void }) {
  const left = missed(round).length;
  const more = Math.min(ROUND, round.rest.length);
  return (
    <div className="pr-end">
      <div className="pr-score">{round.cards.length - left} מתוך {round.cards.length}</div>
      <h2>{left ? "ידעת הפעם" : "ידעת את כולן"}</h2>
      {left > 0 && <p>{left === 1 ? "שאלה אחת נשארה" : `${left} שאלות נשארו`} לתרגול הבא.</p>}
      {more > 0 && <button className="btn pri" onClick={next}>{more === 1 ? "לשאלה האחרונה" : `ל-${more} השאלות הבאות`}</button>}
      {left > 0 && <button className={`btn${more ? "" : " pri"}`} onClick={again}>עוד סיבוב על מה שלא ידעתי</button>}
      <button className={`btn${more || left ? "" : " pri"}`} onClick={home}>לבחור תרגול אחר</button>
      <button className="btn gh" onClick={onClose}>סיום</button>
    </div>
  );
}
