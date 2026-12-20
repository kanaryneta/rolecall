"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { setFirstPassword } from "@/app/actions";
import { Modal } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { authErrorText, isValidUsername, MIN_PASSWORD, USERNAME_HINT } from "@/lib/login";
import type { AccountView } from "@/lib/types";

// "החשבון שלי": the full name (the assistant uses the first word), the
// username, and the password. An account that signed up with Google sets a
// first password here, so it can also sign in with a username or email.
export function AccountDialog({ account, onClose }: { account: AccountView; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(account.name);
  const [username, setUsername] = useState(account.username);
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [passMsg, setPassMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    const nextName = name.trim();
    const nextUsername = username.trim();
    if (nextUsername && !isValidUsername(nextUsername)) {
      setProfileMsg({ ok: false, text: `שם המשתמש לא תקין: ${USERNAME_HINT}.` });
      return;
    }
    const changes: { name?: string; username?: string; displayUsername?: string } = {};
    if (nextName && nextName !== account.name) changes.name = nextName;
    if (nextUsername && nextUsername !== account.username) Object.assign(changes, { username: nextUsername, displayUsername: nextUsername });
    if (!Object.keys(changes).length) {
      setProfileMsg({ ok: true, text: "אין שינויים לשמור." });
      return;
    }
    setBusy(true);
    const { error } = await authClient.updateUser(changes);
    setBusy(false);
    if (error) {
      setProfileMsg({ ok: false, text: authErrorText(error) });
      return;
    }
    setProfileMsg({ ok: true, text: "נשמר." });
    router.refresh();
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setPassMsg(null);
    let error = "";
    if (account.hasPassword) {
      const result = await authClient.changePassword({ currentPassword: current, newPassword: password, revokeOtherSessions: false });
      if (result.error) error = authErrorText(result.error);
    } else {
      const result = await setFirstPassword(password);
      if (!result.ok) error = result.error;
    }
    setBusy(false);
    if (error) {
      setPassMsg({ ok: false, text: error });
      return;
    }
    setCurrent("");
    setPassword("");
    setPassMsg({
      ok: true,
      text: account.hasPassword ? "הסיסמה הוחלפה." : "הסיסמה נשמרה. מעכשיו אפשר להיכנס גם עם שם המשתמש או המייל והסיסמה.",
    });
    router.refresh();
  }

  return (
    <Modal onClose={onClose} small>
      <div className="in account">
        <h2>החשבון שלי</h2>
        <p className="warn" dir="auto">{account.email}</p>

        <form onSubmit={saveProfile} className="auth-form">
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
            <span className="hint">{USERNAME_HINT}</span>
          </label>
          {profileMsg && <p className={profileMsg.ok ? "auth-ok" : "auth-err"} role="status">{profileMsg.text}</p>}
          <div className="foot">
            <button className="btn pri" disabled={busy}>שמירה</button>
          </div>
        </form>

        <form onSubmit={savePassword} className="auth-form account-pass">
          <h3>{account.hasPassword ? "החלפת סיסמה" : "הגדרת סיסמה"}</h3>
          {!account.hasPassword && <p className="warn">כרגע הכניסה היא רק עם Google. עם סיסמה אפשר להיכנס גם עם שם המשתמש או המייל.</p>}
          {account.hasPassword && (
            <label className="label">
              הסיסמה הנוכחית
              <input
                className="input"
                type={show ? "text" : "password"}
                dir="ltr"
                required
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
              required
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
          {passMsg && <p className={passMsg.ok ? "auth-ok" : "auth-err"} role="status">{passMsg.text}</p>}
          <div className="foot">
            <button className="btn pri" disabled={busy}>{account.hasPassword ? "החלפת סיסמה" : "שמירת סיסמה"}</button>
            <button type="button" className="btn" onClick={onClose}>סגירה</button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
