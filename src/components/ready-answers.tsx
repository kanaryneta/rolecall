"use client";

import { useState, useTransition } from "react";
import { addCommonQuestions, deleteAnswer, restoreAnswer, setAnswerFlags } from "@/app/actions";
import { orderAnswers } from "@/lib/answers";
import type { AnswerView } from "@/lib/types";
import { Icon } from "@/components/ui";

// "תשובות מוכנות" at the bottom of the jobs page, after the list. Closed
// until she opens it. A button per question (starred first); a tap shows the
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

  function remove(a: AnswerView) {
    setSelected(null);
    startTransition(async () => {
      const snapshot = await deleteAnswer(a.id);
      if (snapshot) notify(`התשובה "${a.question}" נמחקה`, () => startTransition(() => restoreAnswer(snapshot)));
    });
  }

  function hide(a: AnswerView) {
    setSelected(null);
    flag(a.id, { hidden: true });
    notify(`"${a.question}" הוסתרה`, () => flag(a.id, { hidden: false }));
  }

  return (
    <section className="box ready" aria-labelledby="ready-title">
      <div className="ph">
        <h3 id="ready-title">תשובות מוכנות</h3>
        <button className="btn" aria-expanded={open} aria-controls="ready-body" onClick={() => setOpen(!open)}>
          {open ? "להסתיר את התשובות" : `הצג תשובות מוכנות${shown.length ? ` (${shown.length})` : ""}`}
        </button>
      </div>

      {open && (
        <div id="ready-body">
          {answers.length === 0 ? (
            <p className="warn">עוד אין תשובות. כותבים פעם אחת תשובה טובה, והיא מחכה כאן לאמצע שיחה.</p>
          ) : shown.length === 0 ? (
            <p className="warn">כל התשובות מוסתרות.</p>
          ) : (
            <div className="qa">
              {shown.map((a) => (
                <button key={a.id} className="btn" aria-pressed={selected === a.id} onClick={() => setSelected(selected === a.id ? null : a.id)}>
                  {a.starred && <span className="star" aria-label="מסומנת בכוכב">★</span>}
                  {a.question}
                </button>
              ))}
            </div>
          )}

          {answer && (
            <div className="qa-out">
              <div className="txt">{answer.answer || "עוד לא נכתבה תשובה. אפשר לכתוב אותה ב\"עריכה\"."}</div>
              <div className="acts">
                <button className="btn sm" aria-pressed={answer.starred} disabled={pending} onClick={() => flag(answer.id, { starred: !answer.starred })}>
                  {answer.starred ? "★ להוריד כוכב" : "☆ לסמן בכוכב"}
                </button>
                <button className="btn sm" onClick={() => editAnswer(answer.id)}>עריכה</button>
                <button className="btn sm" disabled={pending} onClick={() => hide(answer)}>להסתיר</button>
                <button className="btn sm gh danger" disabled={pending} onClick={() => remove(answer)}>מחיקה</button>
              </div>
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
                  <button className="btn sm" disabled={pending} onClick={() => flag(a.id, { hidden: false })}>להחזיר</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
