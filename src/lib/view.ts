// Which page is shown, and which job or contact card is open, kept in the
// address (?p=week, ?job=…), so the browser's Back button and a reload keep
// it. Changed with history.pushState in tracker.tsx: no trip to the server,
// since the page already has all the data.

export const PAGES = ["jobs", "week", "cv", "prep", "contacts"] as const;
export type Page = (typeof PAGES)[number];
export type Open = { type: "job" | "contact"; id: string } | null;

export function parseView(params: { get(name: string): string | null }): { page: Page; open: Open } {
  const job = params.get("job");
  if (job) return { page: "jobs", open: { type: "job", id: job } };
  const contact = params.get("contact");
  if (contact) return { page: "jobs", open: { type: "contact", id: contact } };
  const p = params.get("p");
  return { page: PAGES.find((x) => x === p) ?? "jobs", open: null };
}

export function viewUrl(page: Page, open: Open = null) {
  if (open) return `/?${open.type}=${encodeURIComponent(open.id)}`;
  return page === "jobs" ? "/" : `/?p=${page}`;
}
