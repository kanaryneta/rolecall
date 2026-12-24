import type { AnswerLevel, JobEventKind, JobStatus } from "@/generated/prisma/enums";
import type { Day } from "@/lib/dates";
import type { Feedback, InterviewKind } from "@/lib/interview";

// What the browser gets. Plain JSON (strings, not Dates), so the same objects
// work in Server Components, Client Components and tests. Built from database
// rows in `src/lib/data.ts`.

export type JobEventView = {
  id: string;
  kind: JobEventKind;
  status: JobStatus | null;
  text: string;
  createdAt: string;
};

export type Source = { url: string; title: string };

// A file kept with a job, without its bytes (those come from /api/files/[id]).
export type FileView = { id: string; name: string; type: string; size: number; createdAt: string };

export type JobView = {
  id: string;
  company: string;
  role: string;
  status: JobStatus;
  appliedOn: Day | ""; // "" = not applied yet / unknown
  statusSince: Day;
  source: string;
  cvName: string;
  contactName: string;
  phone: string;
  email: string;
  location: string;
  workModel: string;
  salary: string;
  link: string;
  website: string;
  description: string;
  fit: string;
  questions: string;
  notes: string;
  nextStep: string;
  nextDate: Day | "";
  nextTime: string;
  starred: boolean;
  learned: string;
  dismissed: string[]; // "מה דורש טיפול" items closed with ✕ (src/lib/attention.ts)
  followedUpOn: Day | ""; // ✓ on a follow-up: the 10 days count from here
  prep: string;
  research: string;
  sources: Source[];
  files: FileView[];
  createdAt: string;
  updatedAt: string;
  events: JobEventView[]; // newest first
};

export type AnswerView = { id: string; question: string; answer: string; starred: boolean; hidden: boolean; level: AnswerLevel | null; fromInterview: boolean; topic: string; hint: string };
// A practice interview that ended. company and role are "" for a general one.
export type InterviewView = { id: string; kind: InterviewKind; company: string; role: string; feedback: Feedback; day: Day };
export type CvView = { id: string; name: string; forRoles: string; link: string; notes: string; file: FileView | null };
export type ContactView = {
  id: string;
  name: string;
  org: string;
  kind: string;
  phone: string;
  email: string;
  notes: string;
  updatedAt: string;
};

export type TrackerData = {
  jobs: JobView[];
  answers: AnswerView[];
  interviews: InterviewView[]; // newest first
  cvs: CvView[];
  contacts: ContactView[];
  weeklyGoal: number;
};

// "החשבון שלי": who is signed in, and whether they can sign in with a password.
export type AccountView = {
  // What this browser keeps for each user separately (src/lib/user-storage.ts).
  id: string;
  name: string;
  email: string;
  username: string;
  hasPassword: boolean;
  // Can open /admin (src/lib/admin.ts): the menu shows a link to it.
  isAdmin: boolean;
  // Signed in with "כניסה כאורח" (src/lib/guest.ts): demo data, no account
  // settings, and a line on top saying so.
  isGuest: boolean;
};

// The fields a person edits in the job form.
export type JobInputFields = Pick<
  JobView,
  | "company"
  | "role"
  | "status"
  | "appliedOn"
  | "source"
  | "cvName"
  | "contactName"
  | "phone"
  | "email"
  | "location"
  | "workModel"
  | "salary"
  | "link"
  | "website"
  | "description"
  | "fit"
  | "questions"
  | "notes"
  | "nextStep"
  | "nextDate"
  | "nextTime"
  | "starred"
  | "learned"
>;
