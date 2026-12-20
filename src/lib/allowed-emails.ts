// Who may open a new account. Google's "Testing" mode limits sign-in to its
// test users today, but that is one click away in Google Cloud; this list is
// the app's own lock, so strangers can never use (and pay for) the Claude
// analyses or storage. ALLOWED_EMAILS: comma-separated, case doesn't matter.
// Missing or empty: no new accounts at all. People who already have an
// account sign in as usual either way.
export function parseAllowedEmails(value: string | undefined) {
  return (value ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedEmail(email: string, allowed: string[]) {
  return allowed.includes(email.trim().toLowerCase());
}
