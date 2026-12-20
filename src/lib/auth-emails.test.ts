import { describe, expect, it } from "vitest";
import { existingAccountEmail, resetPasswordEmail, verifyEmail } from "@/lib/auth-emails";

describe("auth emails", () => {
  it("greets by first name and carries the link", () => {
    const mail = verifyEmail("נטע כנרי", "https://example.com/api/auth/verify-email?token=abc");
    expect(mail.text).toContain("היי נטע,");
    expect(mail.text).toContain("https://example.com/api/auth/verify-email?token=abc");
    expect(mail.html).toContain('href="https://example.com/api/auth/verify-email?token=abc"');
    expect(mail.html).toContain('dir="rtl"');
  });

  it("escapes what the user typed", () => {
    const mail = resetPasswordEmail("<script>x</script>", "https://example.com/r?a=1&b=2");
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&amp;b=2");
  });

  it("works without a name", () => {
    expect(existingAccountEmail("", "https://example.com/").text.startsWith("היי,")).toBe(true);
  });
});
