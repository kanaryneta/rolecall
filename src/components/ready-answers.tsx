"use client";

import { useState, useTransition } from "react";
import { addCommonQuestions, deleteAnswer, restoreAnswer, setAnswerFlags } from "@/app/actions";
import { orderAnswers } from "@/lib/answers";
import type { AnswerView } from "@/lib/types";
import { Icon } from "@/components/ui";

// "שאלות נפוצות בראיון" under an open job (or contact), for a call. Closed
// until it's opened. A button per question (starred first); a tap shows the
// answer and what can be done with it: star, edit, hide from here, delete
// (with "ביטול"). Hidden answers wait under "מוסתרות" to be brought back.

export function ReadyAnswers({
  answers,
  editAnswer,
  notify,
}: {
  answers: AnswerView[];
  editAnswer: (id: string | null) => void;
  notify: (text: string, undo?: () => void) => void;
}) {
  const [open, setOpen] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { shown, hidden } = orderAnswers(answers);
  const answer = shown.find((a) => a.id === selected);

  const flag = (id: string, flags: { starred?: boolean; hidden?: boolean }) => startTransition(() => setAnswerFlags(id, flags));

  return (
    <section className="box ready" aria-labelledby="ready-title">
      <div className="ph">
        <h3 id="ready-title">שאלות נפוצות בראיון</h3>
        <button className="btn" aria-expanded={open} aria-controls="ready-body" onClick={() => setOpen(!open)}>
          {open ? "להסתיר את השאלות" : `הצג שאלות${shown.length ? ` (${shown.length})` : ""}`}
        </button>
      </div>

      {open && (
        <div id="ready-body">
          {answers.length === 0 ? (
            <p className="warn">עוד אין תשובות. כותבים פעם אחת תשובה טובה, והיא מחכה כאן כדי להתכונן לשיחה.</p>
          ) : shown.length === 0 ? (
            <p className="warn">כל התשובות מוסתרות.</p>
          ) : (
            <div className="qa">
              {shown.map((a) => (
                <button key={a.id} className="btn" aria-pressed={selected === a.id} onClick={() => setSelected(selected === a.id ? null : a.id)}>
                  {a.starred && <span className="star" aria-label="מסומנת בכוכב">★ </span>}
                  {a.question}
                </button>
              ))}
            </div>
          )}

          {answer && (
            <div className="qa-out">
              <div className="txt">{answer.answer || "עוד לא נכתבה תשובה. אפשר לכתוב אותה ב\"עריכה\"."}</div>
              <AnswerActs answer={answer} editAnswer={editAnswer} notify={notify} onGone={() => setSelected(null)} />
            </div>
          )}

          <div className="ready-foot">
            <button className="btn" onClick={() => editAnswer(null)}><Icon name="plus" /> תשובה חדשה</button>
            {answers.length === 0 && (
              <button className="btn sl" disabled={pending} onClick={() => startTransition(() => addCommonQuestions())}>להוסיף 9 שאלות נפוצות</button>
            )}
            {hidden.length > 0 && (
              <button className="btn gh" aria-expanded={showHidden} onClick={() => setShowHidden(!showHidden)}>
                מוסתרות ({hidden.length})
              </button>
            )}
          </div>

          {showHidden && hidden.length > 0 && (
            <ul className="hidden-list">
              {hidden.map((a) => (
                <li key={a.id}>
                  <span>{a.starred && "★ "}{a.question}</span>
                  <button className="ib" aria-label={`להציג שוב: ${a.question}`} title="להציג שוב" disabled={pending} onClick={() => flag(a.id, { hidden: false })}>
                    <Icon name="eye" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

// Star, edit, hide (or show again) and delete for one answer, here and on the
// "הכנה לראיון" page. Hiding and deleting can be undone from the message.
export function AnswerActs({
  answer,
  editAnswer,
  notify,
  onGone,
}: {
  answer: AnswerView;
  editAnswer: (id: string) => void;
  notify: (text: string, undo?: () => void) => void;
  onGone?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const flag = (flags: { starred?: boolean; hidden?: boolean; fromInterview?: boolean }) => startTransition(() => setAnswerFlags(answer.id, flags));

  function remove() {
    onGone?.();
    startTransition(async () => {
      const snapshot = await deleteAnswer(answer.id);
      if (snapshot) notify(`התשובה "${answer.question}" נמחקה`, () => startTransition(() => restoreAnswer(snapshot)));
    });
  }

  function hide() {
    onGone?.();
    flag({ hidden: true });
    notify(`"${answer.question}" הוסתרה`, () => flag({ hidden: false }));
  }

  // From a practice interview to the ready answers, which wait under an open job.
  function toReady() {
    flag({ fromInterview: false, hidden: false });
    notify(`"${answer.question}" עברה לשאלות שחוזרות בכל ראיון`, () => flag({ fromInterview: true }));
  }

  return (
    <div className="acts">
      <button
        className={`ib star-b${answer.starred ? " on" : ""}`}
        aria-pressed={answer.starred}
        aria-label={answer.starred ? "להוריד את הכוכב" : "לסמן בכוכב"}
        title={answer.starred ? "להוריד את הכוכב" : "לסמן בכוכב"}
        disabled={pending}
        onClick={() => flag({ starred: !answer.starred })}
      >
        <Icon name="star" />
      </button>
      <button className="ib" aria-label="עריכה" title="עריכה" onClick={() => editAnswer(answer.id)}>
        <Icon name="pen" />
      </button>
      {answer.fromInterview ? (
        <button className="btn sm" disabled={pending} onClick={toReady}>לשאלות הקבועות שלי</button>
      ) : answer.hidden ? (
        <button className="ib" aria-label="להציג שוב" title="להציג שוב" disabled={pending} onClick={() => flag({ hidden: false })}>
          <Icon name="eye" />
        </button>
      ) : (
        <button className="ib" aria-label="להסתיר" title="להסתיר" disabled={pending} onClick={hide}>
          <Icon name="eyeOff" />
        </button>
      )}
      <button className="ib del" aria-label="מחיקה" title="מחיקה" disabled={pending} onClick={remove}>
        <Icon name="trash" />
      </button>
    </div>
  );
}
