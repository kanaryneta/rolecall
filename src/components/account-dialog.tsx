"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { deleteAccount, setFirstPassword } from "@/app/actions";
import { Modal } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { authErrorText, isValidUsername, MIN_PASSWORD, USERNAME_HINT } from "@/lib/login";
import type { AccountView } from "@/lib/types";

// "החשבון שלי": the full name (the assistant uses the first word), the
// username, and the password. An account that signed up with Google sets a
// first password here, so it can also sign in with a username or email.
// One form and one "שמירה" for everything: with a button per part,
// saving the password lost a username that was typed but not saved.
export function AccountDialog({ account, onClose }: { account: AccountView; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(account.name);
  const [username, setUsername] = useState(account.username);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // After a first password is set, the form asks for the current one next time.
  const [hasPassword, setHasPassword] = useState(account.hasPassword);
  const [deleting, setDeleting] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    const nextName = name.trim();
    const nextUsername = username.trim();
    if (nextUsername && !isValidUsername(nextUsername)) {
      setMsg({ ok: false, text: `שם המשתמש לא תקין: ${USERNAME_HINT}.` });
      return;
    }
    const changes: { name?: string; username?: string; displayUsername?: string } = {};
    if (nextName && nextName !== account.name) changes.name = nextName;
    if (nextUsername && nextUsername !== account.username) Object.assign(changes, { username: nextUsername, displayUsername: nextUsername });
    if (!Object.keys(changes).length && !password) {
      setMsg({ ok: true, text: "אין שינויים לשמור." });
      return;
    }

    setBusy(true);
    setMsg(null);
    const done: string[] = [];
    if (Object.keys(changes).length) {
      const { error } = await authClient.updateUser(changes);
      if (error) {
        setBusy(false);
        setMsg({ ok: false, text: authErrorText(error) });
        return;
      }
      if (changes.name) done.push("השם");
      if (changes.username) done.push("שם המשתמש");
    }
    if (password) {
      let error = "";
      if (hasPassword) {
        const result = await authClient.changePassword({ currentPassword: current, newPassword: password, revokeOtherSessions: false });
        if (result.error) error = authErrorText(result.error);
      } else {
        const result = await setFirstPassword(password);
        if (!result.ok) error = result.error;
      }
      if (error) {
        setBusy(false);
        const before = done.length ? `נשמר: ${done.join(", ")}. ` : "";
        setMsg({ ok: false, text: `${before}הסיסמה לא נשמרה: ${error}` });
        router.refresh();
        return;
      }
      done.push("הסיסמה");
      setHasPassword(true);
      setCurrent("");
      setPassword("");
    }
    setBusy(false);
    setMsg({ ok: true, text: `נשמר: ${done.join(", ")}.` });
    router.refresh();
  }

  return (
    <Modal onClose={onClose} small>
      <form onSubmit={save} className="in account auth-form">
        <h2>החשבון שלי</h2>
        <p className="warn" dir="auto">{account.email}</p>

        <label className="label">
          שם מלא
          <input className="input" required maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          <span className="hint">העוזרת פונה אליך בשם הפרטי.</span>
        </label>
        <label className="label">
          שם משתמש
          <input
            className="input"
            dir="ltr"
            maxLength={30}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <span className="hint">{USERNAME_HINT}. בכניסה אפשר להקליד אותו או את המייל.</span>
        </label>

        <h3 className="account-sec">{hasPassword ? "החלפת סיסמה" : "הגדרת סיסמה"}</h3>
        <p className="warn">
          {hasPassword
            ? "רק אם רוצים להחליף. אחרת משאירים ריק."
            : "כרגע הכניסה היא רק עם Google. עם סיסמה אפשר להיכנס גם עם שם המשתמש או המייל."}
        </p>
        {hasPassword && (
          <label className="label">
            הסיסמה הנוכחית
            <input
              className="input"
              type={show ? "text" : "password"}
              dir="ltr"
              required={Boolean(password)}
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </label>
        )}
        <label className="label">
          {`סיסמה חדשה (${MIN_PASSWORD} תווים לפחות)`}
          <input
            className="input"
            type={show ? "text" : "password"}
            dir="ltr"
            minLength={MIN_PASSWORD}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label className="check">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
          הצגת הסיסמה
        </label>

        {msg && <p className={msg.ok ? "auth-ok" : "auth-err"} role="status">{msg.text}</p>}
        <div className="foot">
          <button className="btn pri" disabled={busy}>{busy ? "שומרים…" : "שמירה"}</button>
          <button type="button" className="btn" onClick={onClose}>סגירה</button>
        </div>
      </form>
      <div className="in del-row">
        <button type="button" className="btn sm gh danger" onClick={() => setDeleting(true)}>מחיקת החשבון</button>
      </div>
      {deleting && <DeleteAccountDialog isAdmin={account.isAdmin} onClose={() => setDeleting(false)} />}
    </Modal>
  );
}

// "מחיקת חשבון" (from the account menu on a phone, and from "החשבון שלי"): a window that
// says plainly the deletion can't be undone, and asks once more. "ביטול" has
// the focus (first in the page, so the dialog gives it the focus when it
// opens), so Enter doesn't delete. An admin's account isn't deleted here
// (the server refuses too): the window says so instead.
export function DeleteAccountDialog({ isAdmin, onClose }: { isAdmin: boolean; onClose: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    setError("");
    const result = await deleteAccount();
    if (!result.ok) {
      setBusy(false);
      setError(result.error);
      return;
    }
    // A full load: nothing of the account stays in this tab's memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload is intended after deleting the account
    window.location.href = "/";
  }

  return (
    <Modal onClose={onClose} small confirm>
      <div className="in del-confirm">
        <h2>למחוק את החשבון?</h2>
        {isAdmin ? (
          <p>זה החשבון של מנהלת האתר, ולכן אי אפשר למחוק אותו מכאן.</p>
        ) : (
          <>
            <p className="del-warn" role="alert">
              <b>המחיקה לא ניתנת לשחזור.</b> החשבון וכל מה שבו יימחקו לתמיד: המשרות, ציר הזמן, הקבצים, קורות
              החיים, אנשי הקשר והתשובות.
            </p>
            <p>אם תרצו לשמור משהו, כדאי להוריד קודם עותק ב&quot;ייצוא לאקסל&quot;.</p>
          </>
        )}
        {error && <p className="auth-err" role="alert">{error}</p>}
        <div className="foot">
          <button className="btn" onClick={onClose}>{isAdmin ? "סגירה" : "ביטול"}</button>
          {!isAdmin && (
            <button className="btn del-yes" disabled={busy} onClick={remove}>
              {busy ? "מוחקים…" : "כן, למחוק לתמיד"}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
