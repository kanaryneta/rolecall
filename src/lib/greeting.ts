// The assistant's hello in a bubble by her button, once after every sign-in
// (Neta's choice, 20.12.2026: not on every visit, which would cover the
// screen just as a recruiter calls). A new account hears who she is; someone
// coming back hears "good to see you again".

export type GreetingKind = "new" | "returning";
export type Greet = { sessionId: string; kind: GreetingKind };

// A sign-in within an hour of opening the account is the first one: the
// confirmation link is valid for an hour, and a Google sign-up signs in at once.
const NEW_ACCOUNT_WINDOW = 60 * 60 * 1000;

export function greetingKind(sessionCreatedAt: Date, userCreatedAt: Date): GreetingKind {
  return sessionCreatedAt.getTime() - userCreatedAt.getTime() < NEW_ACCOUNT_WINDOW ? "new" : "returning";
}

// The chat's first message, and the bubble for a new account.
export function introText(name: string) {
  return `היי${name ? ` ${name}` : ""}! אני העוזרת האישית שלך בחיפוש העבודה 👋 אפשר להתייעץ איתי על כל דבר.`;
}

export function greetingText(kind: GreetingKind, name: string) {
  if (kind === "new") return introText(name);
  return name ? `היי ${name}, טוב לראות אותך שוב! 👋` : "היי, טוב לראות אותך שוב! 👋";
}
