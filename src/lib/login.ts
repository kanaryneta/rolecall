// Pure helpers for the sign-in, sign-up and account forms (src/components/auth-forms.tsx).

// One field takes a username or an email, like GitHub: with an "@" it is an email.
export function loginKind(identifier: string): "email" | "username" {
  return identifier.includes("@") ? "email" : "username";
}

// The same rule as Better Auth's username plugin: 3 to 30 English letters,
// digits, "_" and ".". Checked in the form first, so the error is in Hebrew.
export const USERNAME_HINT = "3 עד 30 תווים: אותיות באנגלית, ספרות, _ או נקודה";
export function isValidUsername(username: string) {
  return /^[a-zA-Z0-9_.]{3,30}$/.test(username);
}

export const MIN_PASSWORD = 8;

// Better Auth's error codes, in Hebrew. Anything else gets a general message.
const ERRORS: Record<string, string> = {
  INVALID_USERNAME_OR_PASSWORD: "שם המשתמש או הסיסמה לא נכונים.",
  INVALID_EMAIL_OR_PASSWORD: "המייל או הסיסמה לא נכונים.",
  INVALID_EMAIL: "כתובת המייל לא תקינה.",
  INVALID_PASSWORD: "הסיסמה הנוכחית לא נכונה.",
  EMAIL_NOT_VERIFIED: "עוד לא אישרת את המייל. שלחנו שוב קישור לאישור, כדאי לבדוק גם בספאם.",
  PASSWORD_TOO_SHORT: `הסיסמה צריכה להיות באורך ${MIN_PASSWORD} תווים לפחות.`,
  PASSWORD_TOO_LONG: "הסיסמה ארוכה מדי.",
  USERNAME_IS_ALREADY_TAKEN: "שם המשתמש הזה כבר תפוס. אפשר לנסות אחר.",
  USERNAME_TOO_SHORT: `שם המשתמש קצר מדי (${USERNAME_HINT}).`,
  USERNAME_TOO_LONG: `שם המשתמש ארוך מדי (${USERNAME_HINT}).`,
  INVALID_USERNAME: `שם המשתמש לא תקין (${USERNAME_HINT}).`,
  INVALID_TOKEN: "הקישור לא תקף או שפג תוקפו. אפשר לבקש קישור חדש.",
  CREDENTIAL_ACCOUNT_NOT_FOUND: "לחשבון הזה עוד אין סיסמה. אפשר להיכנס עם Google ולהגדיר סיסמה ב\"החשבון שלי\".",
  PASSWORD_ALREADY_SET: "כבר יש סיסמה לחשבון.",
  USER_ALREADY_EXISTS: "כבר יש חשבון עם המייל הזה. אפשר להיכנס או לאפס סיסמה.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "כבר יש חשבון עם המייל הזה. אפשר להיכנס או לאפס סיסמה.",
};

export function authErrorText(error: { code?: string; status?: number } | null | undefined) {
  if (error?.status === 429) return "יותר מדי ניסיונות. לחכות דקה ולנסות שוב.";
  return (error?.code && ERRORS[error.code]) || "משהו השתבש. לנסות שוב.";
}

// A wrong username, email or password. The sign-in form then also offers
// "יצירת משתמש חדש", without saying whether the account exists (Neta's
// choice, 20.12.2026: saying so would tell strangers who is registered).
export function isWrongLogin(error: { code?: string } | null | undefined) {
  return error?.code === "INVALID_USERNAME_OR_PASSWORD" || error?.code === "INVALID_EMAIL_OR_PASSWORD";
}
