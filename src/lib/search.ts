import type { ContactView, JobView } from "@/lib/types";

// The quick search: while a recruiter is calling, type a company, a name or a
// few digits of the number on the screen, and find the job.

// Only the digits, with Israel's +972 written the local way (0...), so
// "+972 54-555-1234" and "054 5551234" are the same number.
export function phoneDigits(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("972")) digits = "0" + digits.slice(3);
  return digits;
}

// Three digits are enough to search by phone (the screen may show the end).
const MIN_PHONE_DIGITS = 3;

function phoneMatches(phone: string, query: string) {
  const q = phoneDigits(query);
  return q.length >= MIN_PHONE_DIGITS && phoneDigits(phone).includes(q);
}

export function textMatches(values: string[], query: string) {
  const q = query.trim().toLocaleLowerCase("he");
  return q !== "" && values.some((v) => v.toLocaleLowerCase("he").includes(q));
}

export function jobMatches(job: JobView, query: string) {
  return (
    phoneMatches(job.phone, query) ||
    textMatches([job.company, job.role, job.contactName, job.email, job.location], query)
  );
}

export function contactMatches(contact: ContactView, query: string) {
  return phoneMatches(contact.phone, query) || textMatches([contact.name, contact.org, contact.email], query);
}

// A job belongs to a contact when the job's recruiter field has the contact's
// name, or the job's phone is the contact's phone.
export function jobsOfContact(contact: ContactView, jobs: JobView[]) {
  const name = contact.name.trim();
  const phone = phoneDigits(contact.phone);
  return jobs.filter(
    (job) =>
      (name !== "" && job.contactName.trim() === name) ||
      (phone.length >= 6 && phoneDigits(job.phone) === phone),
  );
}

// Everything the quick search finds: contacts first (an agency recruiter
// calling about several jobs), then jobs, including the jobs of the matching
// contacts (searching a recruiter's number finds the jobs they offered).
export function quickSearch(query: string, jobs: JobView[], contacts: ContactView[]) {
  if (!query.trim()) return { jobs: [], contacts: [] };
  const foundContacts = contacts.filter((c) => contactMatches(c, query));
  const viaContacts = new Set(foundContacts.flatMap((c) => jobsOfContact(c, jobs).map((j) => j.id)));
  const foundJobs = jobs.filter((j) => jobMatches(j, query) || viaContacts.has(j.id));
  return { jobs: foundJobs, contacts: foundContacts };
}
