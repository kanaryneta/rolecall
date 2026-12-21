import { describe, expect, it } from "vitest";
import { formErrors, nextStepIdeas, SECTIONS, sectionOf, sectionSummary, withHttps } from "@/lib/job-form";
import { STATUS_VALUES } from "@/lib/statuses";
import type { JobInputFields } from "@/lib/types";

const empty: JobInputFields = {
  company: "", role: "", status: "APPLIED", appliedOn: "", source: "", cvName: "", contactName: "",
  phone: "", email: "", location: "", workModel: "", salary: "", link: "", website: "", description: "", fit: "",
  questions: "", notes: "", nextStep: "", nextDate: "", nextTime: "", starred: false, learned: "",
};

describe("job form sections", () => {
  it("holds every field that isn't always on screen, once", () => {
    const always = ["company", "role", "status", "nextStep", "nextDate", "nextTime", "starred"];
    const inSections = SECTIONS.flatMap((s) => s.fields as string[]);
    expect([...always, ...inSections].sort()).toEqual(Object.keys(empty).sort());
  });

  it("finds the section of a field with an error", () => {
    expect(sectionOf("email")).toBe("contact");
    expect(sectionOf("company")).toBeUndefined();
  });

  it("says what is in a folded section", () => {
    expect(sectionSummary("contact", empty)).toBe("");
    expect(sectionSummary("contact", { ...empty, contactName: "רון כהן", phone: "054-5550102" })).toBe("רון כהן · 054-5550102");
    expect(sectionSummary("details", { ...empty, location: "חיפה", link: "https://a.co/x" })).toBe("חיפה · קישור למודעה");
    expect(sectionSummary("notes", { ...empty, notes: "שורה ראשונה\nשנייה" })).toBe("שורה ראשונה");
  });
});

describe("nextStepIdeas", () => {
  it("knows every status", () => {
    for (const status of STATUS_VALUES) expect(Array.isArray(nextStepIdeas(status))).toBe(true);
  });
});

describe("withHttps", () => {
  it("completes a bare address and leaves the rest", () => {
    expect(withHttps(" company.com/jobs?id=1 ")).toBe("https://company.com/jobs?id=1");
    expect(withHttps("http://a.co")).toBe("http://a.co");
    expect(withHttps("בלי קישור")).toBe("בלי קישור");
    expect(withHttps("")).toBe("");
  });
});

describe("formErrors", () => {
  it("asks for a company and a role, and checks the email", () => {
    expect(Object.keys(formErrors(empty))).toEqual(["company", "role"]);
    expect(formErrors({ ...empty, company: "א", role: "ב" })).toEqual({});
    expect(Object.keys(formErrors({ ...empty, company: "א", role: "ב", email: "ron" }))).toEqual(["email"]);
  });
});
