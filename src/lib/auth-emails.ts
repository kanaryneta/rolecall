import { firstName } from "@/lib/names";

// The emails the site sends (src/lib/mail.ts sends them): pure, so they are
// tested. Hebrew, right to left, one button. No tracking, no images.

export type Email = { subject: string; text: string; html: string };

const escape = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

function build(name: string, subject: string, lines: string[], button: string, url: string, footer: string): Email {
  const hello = firstName(name) ? `היי ${firstName(name)},` : "היי,";
  const text = [hello, "", ...lines, "", `${button}: ${url}`, "", footer, "", "המשרות שלי"].join("\n");
  const html = `<!doctype html><html dir="rtl" lang="he"><body style="margin:0;padding:24px;background:#eef2f6;font-family:Arial,sans-serif;color:#1d2433">
<div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #d8e0ea;border-radius:14px;padding:28px;text-align:right">
<p style="font-size:18px;font-weight:bold;margin:0 0 16px">${escape(hello)}</p>
${lines.map((l) => `<p style="font-size:16px;line-height:1.6;margin:0 0 12px">${escape(l)}</p>`).join("\n")}
<p style="margin:24px 0"><a href="${escape(url)}" style="display:inline-block;background:#1b3a5c;color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:10px">${escape(button)}</a></p>
<p style="font-size:13px;color:#6b7587;line-height:1.6;margin:0">${escape(footer)}</p>
</div>
<p style="text-align:center;font-size:12px;color:#6b7587">המשרות שלי</p>
</body></html>`;
  return { subject, text, html };
}

export function verifyEmail(name: string, url: string) {
  return build(
    name,
    "אישור המייל ב\"המשרות שלי\"",
    ["נרשמת ל\"המשרות שלי\". נשאר רק לאשר שהמייל הזה שלך, ואז אפשר להתחיל."],
    "לאשר את המייל",
    url,
    "הקישור תקף לשעה. אם לא נרשמת, אפשר להתעלם מהמייל הזה.",
  );
}

export function resetPasswordEmail(name: string, url: string) {
  return build(
    name,
    "איפוס סיסמה ב\"המשרות שלי\"",
    ["ביקשת לאפס את הסיסמה. בלחיצה על הכפתור בוחרים סיסמה חדשה."],
    "לבחור סיסמה חדשה",
    url,
    "הקישור תקף לשעה. אם לא ביקשת, אפשר להתעלם: הסיסמה לא השתנתה.",
  );
}

// Someone tried to sign up with an email that already has an account. The
// sign-up page doesn't say so (it would tell strangers who has an account),
// so the owner hears it here.
export function existingAccountEmail(name: string, url: string) {
  return build(
    name,
    "כבר יש לך חשבון ב\"המשרות שלי\"",
    ["מישהו ניסה להירשם עם המייל הזה, אבל כבר יש לך חשבון. אם זה היית את/ה, אפשר פשוט להיכנס, ואם שכחת את הסיסמה, לאפס אותה בדף הכניסה."],
    "לדף הכניסה",
    url,
    "אם זה לא היית את/ה, לא קרה כלום: החשבון שלך לא השתנה.",
  );
}
