import type { ContactView, JobView } from "@/lib/types";

// Builders for tests: a complete object with sensible defaults.

export function makeJob(fields: Partial<JobView> = {}): JobView {
  return {
    id: "j1",
    company: "חברה",
    role: "מפתח/ת",
    status: "APPLIED",
    appliedOn: "2026-12-01",
    statusSince: "2026-12-01",
    source: "",
    cvName: "",
    contactName: "",
    phone: "",
    email: "",
    location: "",
    workModel: "",
    salary: "",
    link: "",
    website: "",
    description: "",
    fit: "",
    questions: "",
    notes: "",
    nextStep: "",
    nextDate: "",
    nextTime: "",
    starred: false,
    learned: "",
    dismissed: [],
    followedUpOn: "",
    prep: "",
    research: "",
    sources: [],
    files: [],
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    events: [],
    ...fields,
  };
}

export function makeContact(fields: Partial<ContactView> = {}): ContactView {
  return { id: "c1", name: "", org: "", kind: "", phone: "", email: "", notes: "", updatedAt: "2026-12-01T10:00:00.000Z", ...fields };
}
