import { describe, expect, it } from "vitest";
import { authErrorText, isValidUsername, isWrongLogin, loginKind } from "@/lib/login";

describe("login", () => {
  it("tells an email from a username", () => {
    expect(loginKind("neta@example.com")).toBe("email");
    expect(loginKind("neta_k")).toBe("username");
  });

  it("checks usernames like Better Auth does", () => {
    expect(isValidUsername("neta.k_1")).toBe(true);
    expect(isValidUsername("ne")).toBe(false);
    expect(isValidUsername("נטע")).toBe(false);
    expect(isValidUsername("neta k")).toBe(false);
    expect(isValidUsername("a".repeat(31))).toBe(false);
  });

  it("explains errors in Hebrew", () => {
    expect(authErrorText({ code: "INVALID_USERNAME_OR_PASSWORD" })).toBe("שם המשתמש או הסיסמה לא נכונים.");
    expect(authErrorText({ status: 429, code: "X" })).toContain("יותר מדי ניסיונות");
    expect(authErrorText({ code: "SOMETHING_NEW" })).toBe("משהו השתבש. לנסות שוב.");
    expect(authErrorText(null)).toBe("משהו השתבש. לנסות שוב.");
  });

  it("knows a wrong login from other errors", () => {
    expect(isWrongLogin({ code: "INVALID_USERNAME_OR_PASSWORD" })).toBe(true);
    expect(isWrongLogin({ code: "INVALID_EMAIL_OR_PASSWORD" })).toBe(true);
    expect(isWrongLogin({ code: "EMAIL_NOT_VERIFIED" })).toBe(false);
    expect(isWrongLogin(null)).toBe(false);
  });
});
