import { isAllowedEmail, parseAllowedEmails } from "@/lib/allowed-emails";

// Anyone can sign up (Neta's choice, 20.12.2026), and every call to Claude
// costs money on her ANTHROPIC_API_KEY. So users who are not on
// ALLOWED_EMAILS get DAILY_AI_LIMIT calls a day (Israel time): a button
// (fill, prep, research, mail) or a message to the assistant is one call.
export const DAILY_AI_LIMIT = 20;

export const AI_LIMIT_TEXT = `הגעת למכסה היומית של ${DAILY_AI_LIMIT} בקשות ל-Claude. אפשר להמשיך מחר.`;

// How many calls a day this email gets; null means no limit.
export function dailyAiLimit(email: string, allowedEmails: string | undefined) {
  return isAllowedEmail(email, parseAllowedEmails(allowedEmails)) ? null : DAILY_AI_LIMIT;
}

// countAfter: the day's count including this call.
export function withinLimit(countAfter: number, limit: number | null) {
  return limit === null || countAfter <= limit;
}
