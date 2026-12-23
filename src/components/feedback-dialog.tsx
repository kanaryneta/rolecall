"use client";

import { useState, useTransition, type FormEvent } from "react";
import { sendFeedback } from "@/app/actions";
import { MAX_FEEDBACK } from "@/lib/feedback";
import { Modal } from "@/components/ui";

// "מצאתם תקלה או רוצים לתת משוב?": a box to write in, sent to the site's owner by email
// (src/lib/feedback.ts). Opened from the footer on every page, and from the phone's account menu.
export function FeedbackDialog({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  function send(e: FormEvent) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const result = await sendFeedback({ text, page: window.location.pathname + window.location.search });
      if (result.ok) setSent(true);
      else setError(result.error);
    });
  }

  return (
    <Modal onClose={onClose} small>
      {sent ? (
        <div className="in feedback">
          <h2>תודה! 💙</h2>
          <p>ההודעה נשלחה. אני קוראת כל הודעה.</p>
          <div className="foot">
            <button className="btn pri" onClick={onClose} autoFocus>סגירה</button>
          </div>
        </div>
      ) : (
        <form className="in feedback" onSubmit={send}>
          <h2>מצאתם תקלה או רוצים לתת משוב?</h2>
          <p>מוזמנים לכתוב לי. אם זו תקלה, כדאי לכתוב מה לחצתם ומה קרה.</p>
          <label className="label">
            ההודעה
            <textarea
              className="input"
              rows={6}
              required
              maxLength={MAX_FEEDBACK}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          {error && <p className="auth-err" role="alert">{error}</p>}
          <div className="foot">
            <button className="btn pri" disabled={pending || !text.trim()}>{pending ? "שולחים…" : "שליחה"}</button>
            <button type="button" className="btn" onClick={onClose}>ביטול</button>
          </div>
        </form>
      )}
    </Modal>
  );
}
