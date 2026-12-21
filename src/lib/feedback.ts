import { z } from "zod";
import { escape, type Email } from "@/lib/auth-emails";

// "מצאתם תקלה או רוצים לתת משוב?": a short message from anyone signed in,
// sent by email to the site's admins (ADMIN_EMAILS), with who wrote it, from
// which page and device. Nothing is saved on the site. "השב" in the mail app
// answers the writer (not a guest: a guest has no real address).

export const MAX_FEEDBACK = 2000;

export const feedbackSchema = z.object({
  text: z.string().trim().min(1, "כתבו כמה מילים").max(MAX_FEEDBACK, `עד ${MAX_FEEDBACK} תווים`),
  page: z.string().max(200).default(""),
});

export type FeedbackFrom = { name: string; email: string; username: string; isGuest: boolean };

// Who wrote it, as one line.
export function feedbackWriter(from: FeedbackFrom) {
  if (from.isGuest) return "אורח/ת (חשבון דמו)";
  return [from.name, from.username && `@${from.username}`, from.email].filter(Boolean).join(" · ");
}

export function feedbackEmail(text: string, from: FeedbackFrom, page: string, device: string): Email {
  const writer = feedbackWriter(from);
  const first = text.split("\n")[0].slice(0, 50);
  const subject = `משוב ב־RoleCall: ${first}${text.length > first.length ? "…" : ""}`;
  const details: [string, string][] = [
    ["מאת", writer],
    ["עמוד", page || "/"],
    ["מכשיר", device || "לא ידוע"],
  ];
  const plain = [text, "", "---", ...details.map(([k, v]) => `${k}: ${v}`)].join("\n");
  const html = `<!doctype html><html dir="rtl" lang="he"><body style="margin:0;padding:24px;background:#eef2f6;font-family:Arial,sans-serif;color:#1d2433">
<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #d8e0ea;border-radius:14px;padding:24px;text-align:right">
<p style="font-size:13px;color:#6b7587;margin:0 0 12px">משוב חדש מהאתר</p>
<p style="font-size:16px;line-height:1.6;margin:0 0 20px;white-space:pre-wrap">${escape(text)}</p>
<table style="font-size:13px;color:#6b7587;border-top:1px solid #d8e0ea;padding-top:12px;width:100%">
${details.map(([k, v]) => `<tr><td style="padding:2px 0 2px 12px;white-space:nowrap;vertical-align:top">${escape(k)}</td><td style="padding:2px 0" dir="auto">${escape(v)}</td></tr>`).join("\n")}
</table>
</div>
</body></html>`;
  return { subject, text: plain, html };
}
