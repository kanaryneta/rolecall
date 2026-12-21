import { isAllowedEmail, parseAllowedEmails } from "@/lib/allowed-emails";

// ADMIN_EMAILS: who can open /admin (the users table and the activity
// numbers). Neta only, for now. Comma-separated, like ALLOWED_EMAILS. Admins'
// own use is not counted in the activity numbers.
export function isAdmin(email: string, adminEmails = process.env.ADMIN_EMAILS) {
  return isAllowedEmail(email, parseAllowedEmails(adminEmails));
}
