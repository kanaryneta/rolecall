import { describe, expect, it } from "vitest";
import { feedbackEmail, feedbackSchema, feedbackWriter } from "@/lib/feedback";

const neta = { name: "נטע כנרי", email: "neta@example.com", username: "neta", isGuest: false };

describe("feedback", () => {
  it("needs some text, and not too much", () => {
    expect(feedbackSchema.safeParse({ text: "   ", page: "/" }).success).toBe(false);
    expect(feedbackSchema.safeParse({ text: "x".repeat(2001), page: "/" }).success).toBe(false);
    expect(feedbackSchema.parse({ text: "  הכפתור לא עובד  " })).toEqual({ text: "הכפתור לא עובד", page: "" });
  });

  it("says who wrote it, and hides a guest's made-up address", () => {
    expect(feedbackWriter(neta)).toBe("נטע כנרי · @neta · neta@example.com");
    expect(feedbackWriter({ name: "אורח", email: "temp-1@guest.local", username: "", isGuest: true })).toBe("אורח/ת (חשבון דמו)");
  });

  it("puts the first line in the subject and escapes the message", () => {
    const mail = feedbackEmail("<b>שבור</b>\nפרטים", neta, "/?p=week", "iPhone");
    expect(mail.subject).toBe("משוב ב־RoleCall: <b>שבור</b>…");
    expect(mail.html).toContain("&lt;b&gt;שבור&lt;/b&gt;");
    expect(mail.html).not.toContain("<b>שבור");
    expect(mail.text).toContain("עמוד: /?p=week");
    expect(mail.text).toContain("מכשיר: iPhone");
  });
});
