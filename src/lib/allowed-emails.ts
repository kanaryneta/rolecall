// ALLOWED_EMAILS: the people whose use of Claude has no daily limit (the owner and
// whoever they add). Anyone can sign up; everyone else gets
// the daily limit in src/lib/ai-limit.ts. Comma-separated, case doesn't matter.
export function parseAllowedEmails(value: string | undefined) {
  return (value ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedEmail(email: string, allowed: string[]) {
  return allowed.includes(email.trim().toLowerCase());
}
