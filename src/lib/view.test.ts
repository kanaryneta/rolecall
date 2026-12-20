import { describe, expect, it } from "vitest";
import { parseView, viewUrl } from "@/lib/view";

const read = (url: string) => parseView(new URL(url, "https://x.test").searchParams);

describe("view in the address", () => {
  it("opens the jobs page by default, and an unknown page as jobs", () => {
    expect(read("/")).toEqual({ page: "jobs", open: null });
    expect(read("/?p=nope")).toEqual({ page: "jobs", open: null });
  });

  it("reads a page and an open card back from its own address", () => {
    for (const page of ["jobs", "week", "cv", "prep", "contacts"] as const) {
      expect(read(viewUrl(page))).toEqual({ page, open: null });
    }
    expect(read(viewUrl("week", { type: "job", id: "abc" }))).toEqual({ page: "jobs", open: { type: "job", id: "abc" } });
    expect(read(viewUrl("jobs", { type: "contact", id: "c1" }))).toEqual({ page: "jobs", open: { type: "contact", id: "c1" } });
  });
});
