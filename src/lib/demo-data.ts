import type { JobEventKind, JobStatus } from "@/generated/prisma/enums";
import { addDays, type Day } from "@/lib/dates";

// What a guest finds in their account ("כניסה כאורח", Neta's choice,
// 21.12.2026): a made-up job hunt, so a recruiter who opens the site from her
// CV sees every page working at once. The companies, people and phone numbers
// are invented (555 numbers). Dates count from today, so the "השבוע" page
// always has something to show: an interview in two days, a call today, an
// application with no answer, a wish not sent and a rejection with no lesson.

// How long a guest account lives, and the name it gets. Here and not in
// src/lib/guest.ts (the database side), so the browser can show them too.
export const GUEST_DAYS = 7;
export const GUEST_NAME = "אורח";

// Guest accounts opened before this moment are deleted.
export function guestCutoff(now: Date) {
  return new Date(now.getTime() - GUEST_DAYS * 24 * 60 * 60 * 1000);
}

export type DemoEvent = { kind: JobEventKind; status?: JobStatus; text: string; day: Day };

export type DemoJob = {
  company: string;
  role: string;
  status: JobStatus;
  appliedOn: Day | null;
  statusSince: Day;
  source?: string;
  cvName?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  location?: string;
  workModel?: string;
  salary?: string;
  description?: string;
  fit?: string;
  questions?: string;
  notes?: string;
  nextStep?: string;
  nextDate?: Day | null;
  nextTime?: string;
  starred?: boolean;
  learned?: string;
  prep?: string;
  events: DemoEvent[];
};

export type DemoData = {
  jobs: DemoJob[];
  contacts: { name: string; org: string; kind: string; phone: string; email: string; notes: string }[];
  answers: { question: string; answer: string; starred: boolean }[];
  // `file`: which of DEMO_CV_FILES (src/lib/demo-cv-files.ts) it gets, and its name.
  cvs: { name: string; forRoles: string; notes: string; file: { key: "fullStack" | "frontend"; name: string } }[];
};

const applied = (day: Day): DemoEvent => ({ kind: "STATUS", status: "APPLIED", text: "סטטוס: הוגש", day });

export function demoData(today: Day): DemoData {
  const d = (days: number) => addDays(today, days);

  const jobs: DemoJob[] = [
    {
      company: "נובה דאטה",
      role: "מפתח/ת Full Stack",
      status: "INTERVIEW",
      appliedOn: d(-16),
      statusSince: d(-5),
      source: "LinkedIn",
      cvName: "קו״ח Full Stack",
      contactName: "מיכל לוי",
      phone: "052-5550101",
      email: "michal@nova-data.example",
      location: "תל אביב",
      workModel: "היברידי (3 ימים במשרד)",
      salary: "אמרתי 28-30 אלף ברוטו",
      description: "צוות של 6 שבונה מערכת לניתוח נתונים ללקוחות עסקיים. React ו-TypeScript בצד הלקוח, Node.js ו-PostgreSQL בצד השרת.",
      fit: "בדיוק הסטאק שעבדתי איתו בפרויקט הגמר. אוהבת מוצר עם הרבה נתונים וגרפים.",
      questions: "כמה אנשים בצוות? איך נראה הקליטה בחודש הראשון? יש on-call?",
      nextStep: "ראיון טכני שני עם ראש הצוות",
      nextDate: d(2),
      nextTime: "10:30",
      starred: true,
      prep: [
        "מה חשוב לדעת על החברה",
        "סטארטאפ של כ-80 עובדים, גייסו סבב B לפני שנה. המוצר: לוחות בקרה ללקוחות עסקיים.",
        "",
        "שאלות שכדאי להתכונן אליהן",
        "1. ספר/י על פרויקט שבנית מקצה לקצה. (פרויקט הגמר: מעקב משרות עם Next.js ו-Postgres)",
        "2. איך היית מאיץ/ה טבלה עם 100 אלף שורות בדפדפן? (וירטואליזציה, עימוד בשרת)",
        "3. מה ההבדל בין SQL ל-NoSQL ומתי לבחור כל אחד?",
        "",
        "מה לשאול אותם",
        "איך נראה יום עבודה בצוות? מה האתגר הטכני הכי גדול שלהם השנה?",
      ].join("\n"),
      events: [
        applied(d(-16)),
        { kind: "STATUS", status: "SCREEN", text: "סטטוס: שיחת סינון", day: d(-10) },
        { kind: "NOTE", text: "שיחה עם מיכל, 20 דקות. שאלה על ניסיון ב-React ועל ציפיות שכר (אמרתי 28-30). נשמעה מרוצה, אמרה שיחזרו תוך שבוע.", day: d(-10) },
        { kind: "STATUS", status: "INTERVIEW", text: "סטטוס: ראיונות", day: d(-5) },
        { kind: "NOTE", text: "ראיון ראשון עם המנהלת. שאלות על פרויקט הגמר ותרגיל קצר על מערכים. הלך טוב. הבא: ראיון טכני עם ראש הצוות.", day: d(-5) },
      ],
    },
    {
      company: "גלבוע סייבר",
      role: "Backend Developer (Python)",
      status: "SCREEN",
      appliedOn: d(-6),
      statusSince: d(-2),
      source: "חברת השמה (טופ טאלנט)",
      cvName: "קו״ח Full Stack",
      contactName: "רון כהן",
      phone: "054-5550102",
      location: "הרצליה",
      workModel: "משרד",
      description: "פיתוח שירותי צד שרת למערכת זיהוי איומים. Python, FastAPI, Kafka.",
      nextStep: "שיחת סינון טלפונית עם רון",
      nextDate: d(0),
      nextTime: "16:00",
      events: [
        applied(d(-6)),
        { kind: "STATUS", status: "SCREEN", text: "סטטוס: שיחת סינון", day: d(-2) },
        { kind: "NOTE", text: "רון מטופ טאלנט התקשר, קבענו שיחה. ביקש קו״ח מעודכן במייל.", day: d(-2) },
      ],
    },
    {
      company: "קרן מערכות",
      role: "Software Engineer",
      status: "OFFER",
      appliedOn: d(-30),
      statusSince: d(-1),
      source: "הפניה מחבר",
      cvName: "קו״ח Full Stack",
      contactName: "דנה אברהם",
      phone: "03-5550103",
      location: "רמת גן",
      workModel: "היברידי",
      salary: "הציעו 27 אלף ברוטו + קרן השתלמות",
      nextStep: "לתת תשובה על ההצעה",
      nextDate: d(3),
      events: [
        applied(d(-30)),
        { kind: "STATUS", status: "INTERVIEW", text: "סטטוס: ראיונות", day: d(-20) },
        { kind: "NOTE", text: "שלושה ראיונות: HR, טכני ומנהל. מטלת בית של יומיים.", day: d(-8) },
        { kind: "STATUS", status: "OFFER", text: "סטטוס: הצעה", day: d(-1) },
        { kind: "NOTE", text: "דנה התקשרה עם הצעה. ביקשתי עד סוף השבוע לחשוב.", day: d(-1) },
      ],
    },
    {
      company: "פיקסל לאב",
      role: "מפתח/ת Frontend ג׳וניור",
      status: "TASK",
      appliedOn: d(-9),
      statusSince: d(-3),
      source: "אתר החברה",
      cvName: "קו״ח Frontend",
      location: "ירושלים",
      workModel: "מהבית",
      nextStep: "להגיש את מטלת הבית (דף נחיתה ב-React)",
      nextDate: d(4),
      events: [applied(d(-9)), { kind: "STATUS", status: "TASK", text: "סטטוס: מטלת בית", day: d(-3) }],
    },
    {
      company: "אורבית פינטק",
      role: "Frontend Developer (React)",
      status: "APPLIED",
      appliedOn: d(-13),
      statusSince: d(-13),
      source: "AllJobs",
      cvName: "קו״ח Frontend",
      location: "תל אביב",
      events: [applied(d(-13))],
    },
    {
      company: "מגדל מדיה",
      role: "Web Developer",
      status: "APPLIED",
      appliedOn: d(-3),
      statusSince: d(-3),
      source: "LinkedIn",
      cvName: "קו״ח Frontend",
      location: "פתח תקווה",
      events: [applied(d(-3))],
    },
    {
      company: "שחף ענן",
      role: "DevOps ג׳וניור",
      status: "WISH",
      appliedOn: null,
      statusSince: d(-4),
      source: "LinkedIn",
      notes: "לבקש מיואב הפניה, הוא מכיר שם מישהו.",
      events: [{ kind: "STATUS", status: "WISH", text: "סטטוס: רוצה להגיש", day: d(-4) }],
    },
    {
      company: "תבור תוכנה",
      role: "QA Automation",
      status: "REJECTED",
      appliedOn: d(-21),
      statusSince: d(-3),
      source: "Drushim",
      cvName: "קו״ח Full Stack",
      events: [
        applied(d(-21)),
        { kind: "STATUS", status: "SCREEN", text: "סטטוס: שיחת סינון", day: d(-12) },
        { kind: "STATUS", status: "REJECTED", text: "סטטוס: נדחה", day: d(-3) },
      ],
    },
  ];

  return {
    jobs,
    contacts: [
      { name: "מיכל לוי", org: "נובה דאטה", kind: "מגייס/ת בחברה", phone: "052-5550101", email: "michal@nova-data.example", notes: "נעימה, עונה מהר בוואטסאפ." },
      { name: "רון כהן", org: "טופ טאלנט", kind: "חברת השמה", phone: "054-5550102", email: "", notes: "עובד בעיקר עם חברות סייבר." },
      { name: "דנה אברהם", org: "קרן מערכות", kind: "מגייס/ת בחברה", phone: "03-5550103", email: "", notes: "" },
      { name: "יואב פרץ", org: "שחף ענן", kind: "חבר/ה שהפנה", phone: "050-5550104", email: "", notes: "חבר מהלימודים." },
    ],
    answers: [
      {
        question: "ספר/י על עצמך",
        answer: "סיימתי לימודי פיתוח תוכנה ובניתי כמה פרויקטים מקצה לקצה, האחרון מערכת למעקב אחרי חיפוש עבודה עם Next.js ו-Postgres. אני אוהבת לבנות דברים שאנשים באמת משתמשים בהם.",
        starred: true,
      },
      {
        question: "מה ציפיות השכר שלך?",
        answer: "בטווח של 26-30 אלף ברוטו, תלוי בתנאים ובאופי התפקיד.",
        starred: true,
      },
      {
        question: "למה דווקא אצלנו?",
        answer: "המוצר שלכם עובד עם הרבה נתונים, ואני נהנית מהחיבור בין צד השרת לממשק. אני מחפשת צוות שאפשר ללמוד ממנו הרבה.",
        starred: false,
      },
      {
        question: "מה החולשה שלך?",
        answer: "לפעמים אני משקיעה יותר מדי בליטוש. למדתי לעבוד עם רשימת משימות ולהגדיר מראש מתי משהו מספיק טוב.",
        starred: false,
      },
    ],
    cvs: [
      { name: "קו״ח Full Stack", forRoles: "Full Stack, Backend", notes: "עם פרויקט הגמר בראש", file: { key: "fullStack", name: "נועה ברק - Full Stack.pdf" } },
      { name: "קו״ח Frontend", forRoles: "Frontend, Web", notes: "דגש על React ועיצוב", file: { key: "frontend", name: "נועה ברק - Frontend.pdf" } },
    ],
  };
}
