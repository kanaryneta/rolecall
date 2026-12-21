"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { authClient } from "@/lib/auth-client";
import { authErrorText, isValidUsername, isWrongLogin, loginKind, MIN_PASSWORD, USERNAME_HINT } from "@/lib/login";
import { firstName } from "@/lib/names";

// The signed-out pages (Neta's choice, 20.12.2026), built like Semel's sign-in
// with GitHub's order: the logo on top, a card with username or email and
// password, Google below it, and "יצירת משתמש חדש" at the bottom. Under the
// card, a short list of what the site does.

// "שלום, נטע / לא אני": the last sign-in on this device, if "לזכור אותי" was on.
const REMEMBER_KEY = "last-login";
type Remembered = { name: string; login: string };

function readRemembered(): Remembered | null {
  try {
    const saved = JSON.parse(localStorage.getItem(REMEMBER_KEY) ?? "null");
    return saved && typeof saved.login === "string" ? { name: String(saved.name ?? ""), login: saved.login } : null;
  } catch {
    return null;
  }
}

// A full page load, so the tracker starts fresh with the new session.
function goHome() {
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload is intended after signing in
  window.location.href = "/";
}

const FEATURES = [
  "דף שליפה לשיחה: מקלידים שם או מספר ויודעים מיד על איזו משרה מדובר",
  "תזכורות לראיונות, הגשות בלי תשובה ויעד הגשות שבועי",
  "מחקר על החברה, הכנה לשיחה וטיוטות מייל עם Claude",
  "הכול נשמר ומסתנכרן בין המחשב לטלפון",
];

export function AuthShell({ children, above, below }: { children: ReactNode; above?: ReactNode; below?: ReactNode }) {
  return (
    <main className="band auth">
      <div className="auth-col">
        <header className="auth-head">
          <Logo className="logo auth-logo" />
          <h1>RoleCall</h1>
          <p>כל חיפוש העבודה במקום אחד</p>
        </header>
        {above}
        <div className="auth-card">{children}</div>
        {below}
        <ul className="auth-checks">
          {FEATURES.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <p className="auth-privacy"><a href="/privacy">פרטיות: מה נשמר ואיך מוחקים</a></p>
      </div>
    </main>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  show,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  show: boolean;
}) {
  return (
    <label className="label">
      {label}
      <input
        className="input"
        type={show ? "text" : "password"}
        dir="ltr"
        required
        minLength={autoComplete === "new-password" ? MIN_PASSWORD : undefined}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

function GoogleButton({ label }: { label: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn auth-google"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        authClient.signIn.social({ provider: "google", callbackURL: "/", errorCallbackURL: "/?error=google" }).catch(() => setBusy(false));
      }}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true" width="20" height="20">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
      {label}
    </button>
  );
}

function Or() {
  return <div className="auth-or"><span>או</span></div>;
}

type Mode = "signin" | "signup" | "forgot";
// What was typed in the sign-in form, carried to the sign-up form.
type Prefill = { email: string; username: string };
const NO_PREFILL: Prefill = { email: "", username: "" };

export function SignInPage() {
  const [mode, setMode] = useState<Mode>("signin");
  const [sent, setSent] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [prefill, setPrefill] = useState<Prefill>(NO_PREFILL);

  // A link from an email that didn't work lands back here with ?error=.
  useEffect(() => {
    const error = new URLSearchParams(window.location.search).get("error");
    if (!error) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the address once
    setNotice(
      error === "google"
        ? "הכניסה עם Google לא הצליחה. אפשר לנסות שוב, או להיכנס עם שם משתמש וסיסמה."
        : "הקישור לא תקף או שפג תוקפו. אפשר להיכנס ולקבל קישור חדש.",
    );
    window.history.replaceState(null, "", "/");
  }, []);

  const go = (next: Mode, carry: Prefill = NO_PREFILL) => {
    setPrefill(carry);
    setMode(next);
    setSent(null);
    setNotice("");
    window.scrollTo(0, 0);
  };

  if (sent) {
    return (
      <AuthShell>
        <h2>לבדוק את המייל</h2>
        <p className="auth-text">{sent}</p>
        {/* The site's emails often land in spam (a new Gmail account and a
            vercel.app link), so this is a highlighted box, not a grey line. */}
        <p className="auth-msg">
          <b>לא רואים את המייל?</b> כדאי לבדוק בתיקיית הספאם. אם הוא שם, לסמן &quot;לא ספאם&quot;, וככה המיילים הבאים יגיעו לתיבה הרגילה.
        </p>
        <p className="warn">הקישור תקף לשעה.</p>
        <button className="btn pri auth-wide" onClick={() => go("signin")}>חזרה לכניסה</button>
      </AuthShell>
    );
  }

  if (mode === "signup") {
    return (
      <AuthShell below={<p className="auth-switch">כבר יש לך חשבון? <button className="link" onClick={() => go("signin")}>כניסה</button></p>}>
        <SignUpForm onSent={setSent} prefill={prefill} />
      </AuthShell>
    );
  }

  if (mode === "forgot") {
    return (
      <AuthShell below={<p className="auth-switch"><button className="link" onClick={() => go("signin")}>חזרה לכניסה</button></p>}>
        <ForgotForm onSent={setSent} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      above={<GuestBox />}
      below={<p className="auth-switch">אין לך חשבון? <button className="link" onClick={() => go("signup")}>יצירת משתמש חדש</button></p>}
    >
      {notice && <p className="auth-msg" role="alert">{notice}</p>}
      <SignInForm
        onForgot={() => go("forgot")}
        onSignUp={(login) => go("signup", loginKind(login) === "email" ? { email: login, username: "" } : { email: "", username: login })}
      />
    </AuthShell>
  );
}

function SignInForm({ onForgot, onSignUp }: { onForgot: () => void; onSignUp: (login: string) => void }) {
  const [remembered, setRemembered] = useState<Remembered | null>(null);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [wrongLogin, setWrongLogin] = useState(false);
  const [busy, setBusy] = useState(false);

  // The device's last sign-in, after the first render (the server can't know it).
  useEffect(() => {
    const saved = readRemembered();
    if (!saved) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the browser's storage once
    setRemembered(saved);
    setLogin(saved.login);
  }, []);

  function forget() {
    localStorage.removeItem(REMEMBER_KEY);
    setRemembered(null);
    setLogin("");
    setPassword("");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const id = login.trim();
    if (!id || !password) return;
    setBusy(true);
    setError("");
    setWrongLogin(false);
    const { data, error } =
      loginKind(id) === "email"
        ? await authClient.signIn.email({ email: id, password })
        : await authClient.signIn.username({ username: id, password });
    if (error || !data) {
      setError(authErrorText(error));
      setWrongLogin(isWrongLogin(error));
      setBusy(false);
      return;
    }
    try {
      if (remember) localStorage.setItem(REMEMBER_KEY, JSON.stringify({ name: firstName(data.user.name), login: id }));
      else localStorage.removeItem(REMEMBER_KEY);
    } catch {}
    goHome();
  }

  return (
    <form onSubmit={submit} className="auth-form">
      {remembered ? (
        <p className="auth-hello">
          שלום, <b>{remembered.name || remembered.login}</b>
          <button type="button" className="link" onClick={forget}>לא אני</button>
        </p>
      ) : (
        <h2>כניסה</h2>
      )}
      <label className="label">
        שם משתמש או מייל
        <input
          className="input"
          dir="ltr"
          required
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={login}
          onChange={(e) => setLogin(e.target.value)}
        />
      </label>
      <div className="auth-pass">
        <PasswordField label="סיסמה" value={password} onChange={setPassword} autoComplete="current-password" show={show} />
        <button type="button" className="link auth-forgot" onClick={onForgot}>שכחתי סיסמה</button>
      </div>
      <Check checked={show} onChange={setShow}>הצגת הסיסמה</Check>
      <Check checked={remember} onChange={setRemember}>לזכור אותי במכשיר הזה</Check>
      {error && (
        <div className="auth-err" role="alert">
          <p>{error}</p>
          {wrongLogin && (
            <p className="auth-err-more">
              עוד אין לך חשבון? <button type="button" className="link" onClick={() => onSignUp(login.trim())}>יצירת משתמש חדש</button>
            </p>
          )}
        </div>
      )}
      <button className="btn pri auth-wide" disabled={busy}>{busy ? "נכנסים…" : "כניסה"}</button>
      <Or />
      <GoogleButton label="כניסה עם Google" />
    </form>
  );
}

// "כניסה כאורח" (src/lib/guest.ts): for recruiters who come from Neta's CV,
// above the sign-in card so they see it at once (Neta's choice, 21.12.2026).
// A private demo account, no sign-up. It is deleted after GUEST_DAYS days,
// but the page doesn't say so: for a demo it doesn't matter (her choice).
function GuestBox() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function enter() {
    setBusy(true);
    setError("");
    const { error } = await authClient.signIn.anonymous();
    if (error) {
      setError(authErrorText(error));
      setBusy(false);
      return;
    }
    goHome();
  }

  return (
    <div className="auth-guest">
      <p><b>רק רוצים להציץ?</b> אפשר להיכנס כאורח, בלי הרשמה, לחשבון דמו עם משרות לדוגמה.</p>
      {error && <p className="auth-err" role="alert">{error}</p>}
      <button type="button" className="btn auth-wide" disabled={busy} onClick={enter}>{busy ? "נכנסים…" : "כניסה כאורח"}</button>
    </div>
  );
}

function SignUpForm({ onSent, prefill }: { onSent: (text: string) => void; prefill: Prefill }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState(prefill.email);
  const [username, setUsername] = useState(prefill.username);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!isValidUsername(username.trim())) {
      setError(`שם המשתמש לא תקין: ${USERNAME_HINT}.`);
      return;
    }
    setBusy(true);
    setError("");
    const { error } = await authClient.signUp.email({
      name: name.trim(),
      email: email.trim(),
      username: username.trim(),
      displayUsername: username.trim(),
      password,
      callbackURL: "/",
    });
    setBusy(false);
    if (error) {
      setError(authErrorText(error));
      return;
    }
    window.scrollTo(0, 0);
    onSent(`שלחנו קישור לאישור ל-${email.trim()}. אחרי הלחיצה עליו נכנסים לאתר.`);
  }

  return (
    <form onSubmit={submit} className="auth-form">
      <h2>יצירת משתמש חדש</h2>
      <label className="label">
        שם מלא
        <input className="input" required autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="label">
        מייל
        <input className="input" type="email" dir="ltr" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="label">
        שם משתמש
        <input
          className="input"
          dir="ltr"
          required
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={30}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <span className="hint">{USERNAME_HINT}</span>
      </label>
      <PasswordField label={`סיסמה (${MIN_PASSWORD} תווים לפחות)`} value={password} onChange={setPassword} autoComplete="new-password" show={show} />
      <Check checked={show} onChange={setShow}>הצגת הסיסמה</Check>
      {error && <p className="auth-err" role="alert">{error}</p>}
      <button className="btn pri auth-wide" disabled={busy}>{busy ? "יוצרים…" : "יצירת משתמש"}</button>
      <Or />
      <GoogleButton label="הרשמה עם Google" />
    </form>
  );
}

function ForgotForm({ onSent }: { onSent: (text: string) => void }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await authClient.requestPasswordReset({ email: email.trim(), redirectTo: "/reset-password" });
    setBusy(false);
    if (error) {
      setError(authErrorText(error));
      return;
    }
    // The same answer whether or not there is such an account.
    window.scrollTo(0, 0);
    onSent(`אם יש חשבון עם ${email.trim()}, שלחנו אליו קישור לבחירת סיסמה חדשה.`);
  }

  return (
    <form onSubmit={submit} className="auth-form">
      <h2>שכחתי סיסמה</h2>
      <p className="auth-text">נשלח קישור לבחירת סיסמה חדשה למייל של החשבון.</p>
      <label className="label">
        מייל
        <input className="input" type="email" dir="ltr" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      {error && <p className="auth-err" role="alert">{error}</p>}
      <button className="btn pri auth-wide" disabled={busy}>{busy ? "שולחים…" : "שליחת קישור"}</button>
    </form>
  );
}

// /reset-password?token=…, from the email. Better Auth sends ?error=INVALID_TOKEN
// when the link is old or was already used.
export function ResetPasswordForm({ token, invalid }: { token: string; invalid: boolean }) {
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState(invalid || !token ? authErrorText({ code: "INVALID_TOKEN" }) : "");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    setBusy(false);
    if (error) setError(authErrorText(error));
    else setDone(true);
  }

  if (done) {
    return (
      <AuthShell>
        <h2>הסיסמה עודכנה</h2>
        <p className="auth-text">אפשר להיכנס עם הסיסמה החדשה. מכשירים שהיו מחוברים יבקשו להיכנס מחדש.</p>
        <Link className="btn pri auth-wide" href="/">לכניסה</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell below={<p className="auth-switch"><Link href="/">חזרה לכניסה</Link></p>}>
      <form onSubmit={submit} className="auth-form">
        <h2>סיסמה חדשה</h2>
        <PasswordField label={`סיסמה חדשה (${MIN_PASSWORD} תווים לפחות)`} value={password} onChange={setPassword} autoComplete="new-password" show={show} />
        <Check checked={show} onChange={setShow}>הצגת הסיסמה</Check>
        {error && <p className="auth-err" role="alert">{error}</p>}
        <button className="btn pri auth-wide" disabled={busy || !token}>{busy ? "שומרים…" : "שמירת הסיסמה"}</button>
      </form>
    </AuthShell>
  );
}
