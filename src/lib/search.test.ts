import { describe, expect, it } from "vitest";
import { jobsOfContact, phoneDigits, quickSearch } from "@/lib/search";
import { makeContact, makeJob } from "@/lib/test-data";

describe("phoneDigits", () => {
  it("writes +972 the local way", () => {
    expect(phoneDigits("+972 54-555-1234")).toBe("0545551234");
    expect(phoneDigits("054 555 1234")).toBe("0545551234");
  });
});

describe("quickSearch", () => {
  const monday = makeJob({ id: "a", company: "מנדיי", contactName: "דנה לוי", phone: "054-555-1234" });
  const intel = makeJob({ id: "b", company: "Intel", role: "Validation", contactName: "רון כהן" });
  const ron = makeContact({ id: "r", name: "רון כהן", org: "השמה פלוס", phone: "+972-52-555-9876" });

  it("finds a job by company, recruiter or the end of the phone number", () => {
    expect(quickSearch("מנד", [monday, intel], []).jobs.map((j) => j.id)).toEqual(["a"]);
    expect(quickSearch("דנה", [monday, intel], []).jobs.map((j) => j.id)).toEqual(["a"]);
    expect(quickSearch("1234", [monday, intel], []).jobs.map((j) => j.id)).toEqual(["a"]);
    expect(quickSearch("intel", [monday, intel], []).jobs.map((j) => j.id)).toEqual(["b"]);
  });

  it("needs at least 3 digits to search by phone", () => {
    expect(quickSearch("12", [monday], []).jobs).toEqual([]);
  });

  it("finds a recruiter's jobs by the recruiter's number", () => {
    const found = quickSearch("9876", [monday, intel], [ron]);
    expect(found.contacts.map((c) => c.id)).toEqual(["r"]);
    expect(found.jobs.map((j) => j.id)).toEqual(["b"]);
  });

  it("finds nothing for an empty query", () => {
    expect(quickSearch("  ", [monday], [ron])).toEqual({ jobs: [], contacts: [] });
  });
});

describe("jobsOfContact", () => {
  it("links by name or by the same phone number", () => {
    const contact = makeContact({ name: "דנה", phone: "0545551234" });
    const byName = makeJob({ id: "1", contactName: " דנה " });
    const byPhone = makeJob({ id: "2", phone: "+972 54 555 1234" });
    const other = makeJob({ id: "3", contactName: "דנה לוי" });
    expect(jobsOfContact(contact, [byName, byPhone, other]).map((j) => j.id)).toEqual(["1", "2"]);
  });
});
