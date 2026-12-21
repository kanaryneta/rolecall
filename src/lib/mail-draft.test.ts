import { describe, expect, it } from "vitest";
import { draftOnly, mailtoLink, splitDraft } from "@/lib/mail-draft";

const draft = "נושא: תודה על הראיון\n\nהיי מיכל,\nתודה רבה על השיחה היום.\n\nבברכה,\nנטע כנרי";

describe("draftOnly", () => {
  it("drops a paragraph Claude wrote before the subject line", () => {
    const text = "לפי הנתונים, הסטטוס הוא \"רוצה להגיש\". לכן ניסחתי פנייה כללית.\n\nנושא: בירור לגבי המשרה\nשלום רב,\nבברכה,\nנטע";
    expect(draftOnly(text)).toBe("נושא: בירור לגבי המשרה\nשלום רב,\nבברכה,\nנטע");
    expect(splitDraft(text).subject).toBe("בירור לגבי המשרה");
    expect(splitDraft(text).body.startsWith("שלום רב,")).toBe(true);
  });

  it("keeps the text when there is no subject line (still being written)", () => {
    expect(draftOnly("  כותב…  ")).toBe("כותב…");
  });
});

describe("splitDraft", () => {
  it("takes the subject from the first line", () => {
    expect(splitDraft(draft)).toEqual({
      subject: "תודה על הראיון",
      body: "היי מיכל,\nתודה רבה על השיחה היום.\n\nבברכה,\nנטע כנרי",
    });
  });

  it("keeps everything as the body when there is no subject line", () => {
    expect(splitDraft("היי,\nמה שלומך?")).toEqual({ subject: "", body: "היי,\nמה שלומך?" });
  });

  it("finds the subject after empty lines", () => {
    expect(splitDraft("\n  נושא:  מעקב \nגוף").subject).toBe("מעקב");
  });
});

describe("mailtoLink", () => {
  it("puts the address, the subject and the body in the link, with CRLF line breaks", () => {
    const link = mailtoLink(draft, "michal@nova.example");
    expect(link.startsWith("mailto:michal@nova.example?subject=")).toBe(true);
    const params = new URLSearchParams(link.split("?")[1]);
    expect(params.get("subject")).toBe("תודה על הראיון");
    expect(params.get("body")).toBe("היי מיכל,\r\nתודה רבה על השיחה היום.\r\n\r\nבברכה,\r\nנטע כנרי");
    expect(link).toContain("%0D%0A");
  });

  it("works with no address", () => {
    expect(mailtoLink("נושא: א\nב")).toBe("mailto:?subject=%D7%90&body=%D7%91");
  });

  it("encodes characters that would break the link", () => {
    const link = mailtoLink("נושא: Q&A #1\nyes? 100%");
    const params = new URLSearchParams(link.split("?")[1]);
    expect(params.get("subject")).toBe("Q&A #1");
    expect(params.get("body")).toBe("yes? 100%");
  });
});
