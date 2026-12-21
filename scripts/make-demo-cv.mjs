// Makes the two CV files of the demo account ("כניסה כאורח") and writes them
// into src/lib/demo-cv-files.ts:
//
//   node scripts/make-demo-cv.mjs
//
// Prints an HTML page to PDF with the Chrome on this Mac, in a temporary
// profile. The person, workplaces and contact details are made up, and each
// page says so.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const education = {
  title: "השכלה",
  items: [{ name: "הנדסאית תוכנה", where: "מכללה טכנולוגית", when: "2023–2025", lines: ["פרויקט גמר בציון 96. קורסים: מבני נתונים, מסדי נתונים, פיתוח Web."] }],
};
const work = (lines) => ({
  title: "ניסיון",
  items: [
    { name: "מפתחת Web (משרת סטודנטית)", where: "סטודיו רימון", when: "2024–2025", lines },
    { name: "תמיכה טכנית", where: "גלים תקשורת", when: "2022–2024", lines: ["מענה ללקוחות עסקיים, איתור תקלות וכתיבת מדריכים קצרים לצוות."] },
  ],
});

const CVS = [
  {
    key: "fullStack",
    role: "Full Stack Developer",
    about: "מפתחת Full Stack בתחילת הדרך, עם פרויקטים שבניתי מקצה לקצה: ממשק, שרת ומסד נתונים. אוהבת מוצרים עם הרבה נתונים, ולהבין למה משהו עובד ולא רק שהוא עובד.",
    skills: ["TypeScript", "React", "Next.js", "Node.js", "Python", "PostgreSQL", "REST", "Git"],
    sections: [
      {
        title: "פרויקטים",
        items: [
          { name: "מעקב אחרי חיפוש עבודה", where: "פרויקט גמר", when: "2025", lines: ["אפליקציה עם Next.js ו-PostgreSQL: הרשמה, חיפוש, תזכורות ותצוגה לטלפון.", "תכנון מסד הנתונים, בדיקות אוטומטיות ופריסה לענן."] },
          { name: "לוח נתונים לתחבורה ציבורית", where: "פרויקט אישי", when: "2024", lines: ["שירות Python שאוסף נתונים פתוחים, ו-API שמציג אותם בגרפים ב-React."] },
        ],
      },
      work(["פיתוח מסכי ניהול ב-React וחיבור שלהם לשרת Node.js.", "קיצור זמן הטעינה של דוח מרכזי בעזרת אינדקסים ועימוד בשרת."]),
      education,
    ],
  },
  {
    key: "frontend",
    role: "Frontend Developer",
    about: "מפתחת Frontend עם עין לעיצוב. בונה ממשקים נגישים ומהירים ב-React, בעברית ובאנגלית, ונהנית לקחת סקיצה ולהפוך אותה למסך שנעים להשתמש בו.",
    skills: ["React", "TypeScript", "Next.js", "CSS", "Tailwind", "Figma", "נגישות", "Git"],
    sections: [
      work(["בניית אתרים ודפי נחיתה ב-React לפי עיצוב ב-Figma, כולל עברית מימין לשמאל.", "הקמת ספריית רכיבים משותפת: כפתורים, טפסים וחלונות."]),
      {
        title: "פרויקטים",
        items: [
          { name: "מעקב אחרי חיפוש עבודה", where: "פרויקט גמר", when: "2025", lines: ["עיצוב ופיתוח הממשק: מצב בהיר וכהה, גודל טקסט משתנה והתאמה לטלפון."] },
          { name: "ספר מתכונים משפחתי", where: "פרויקט אישי", when: "2024", lines: ["אתר עם חיפוש וסינון, שעובד גם בלי חיבור לרשת."] },
        ],
      },
      education,
    ],
  },
];

const html = (cv) => `<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><title>נועה ברק - ${cv.role}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;700;800&display=block">
<style>
@page { size: A4; margin: 0 }
* { box-sizing: border-box; margin: 0; -webkit-print-color-adjust: exact }
body { font: 400 11.5pt/1.55 Heebo, sans-serif; color: #0f172a; width: 210mm; height: 296mm; display: flex; flex-direction: column }
header { background: #002855; color: #fff; padding: 15mm 18mm 11mm }
h1 { font-size: 31pt; font-weight: 800; line-height: 1.1 }
header .role { font-size: 15pt; font-weight: 700; color: #9cc3ff; margin-top: 1mm }
header .to { display: flex; gap: 7mm; margin-top: 5mm; font-size: 10.5pt }
main { flex: 1; padding: 9mm 18mm 0; display: grid; align-content: start; gap: 7mm }
.skills { display: flex; flex-wrap: wrap; gap: 2mm; margin-top: 4mm }
.skills span { background: #eef4ff; color: #0052b4; font-weight: 700; font-size: 10pt; padding: .8mm 3.5mm; border-radius: 99px }
h2 { font-size: 13.5pt; font-weight: 800; color: #0066e0; border-bottom: .4mm solid #e2e8f0; padding-bottom: 1mm; margin-bottom: 3mm }
.it + .it { margin-top: 4mm }
.it > div { display: flex; align-items: baseline; gap: 2.5mm }
.it b { font-weight: 700 } .it i { font-style: normal; color: #64748b } .it time { margin-inline-start: auto; color: #64748b; font-size: 10.5pt }
.it ul { padding-inline-start: 5mm; list-style: disc }
footer { padding: 0 18mm 9mm; font-size: 9pt; color: #64748b }
</style>
<header><h1>נועה ברק</h1><div class="role" dir="ltr" style="text-align:right">${cv.role}</div>
<div class="to"><span>תל אביב</span><span dir="ltr">050-5550199</span><span dir="ltr">noa.barak@mail.example</span></div></header>
<main><div><p>${cv.about}</p><div class="skills">${cv.skills.map((s) => `<span>${s}</span>`).join("")}</div></div>
${cv.sections.map((s) => `<section><h2>${s.title}</h2>${s.items.map((i) => `<div class="it"><div><b>${i.name}</b><i>${i.where}</i><time dir="ltr">${i.when}</time></div><ul>${i.lines.map((l) => `<li>${l}</li>`).join("")}</ul></div>`).join("")}</section>`).join("")}
</main><footer>קורות חיים לדוגמה מחשבון הדמו של RoleCall. השם, המקומות והפרטים מומצאים.</footer></html>`;

const dir = mkdtempSync(join(tmpdir(), "demo-cv-"));
try {
  const files = CVS.map((cv) => {
    const page = join(dir, `${cv.key}.html`);
    const pdf = join(dir, `${cv.key}.pdf`);
    writeFileSync(page, html(cv));
    execFileSync(CHROME, ["--headless", "--disable-gpu", "--no-first-run", `--user-data-dir=${join(dir, "profile")}`, "--no-pdf-header-footer", "--virtual-time-budget=8000", `--print-to-pdf=${pdf}`, `file://${page}`], { stdio: "ignore", timeout: 40_000 });
    const bytes = readFileSync(pdf);
    if (process.argv[2]) writeFileSync(join(process.argv[2], `${cv.key}.pdf`), bytes);
    console.log(cv.key, bytes.length, "bytes");
    return `  ${cv.key}: "${bytes.toString("base64")}",`;
  });
  writeFileSync(
    "src/lib/demo-cv-files.ts",
    `// Made by scripts/make-demo-cv.mjs, don't edit by hand: the demo account's two\n// CV files (PDF, base64). Server only: nothing in the browser may import it.\nexport const DEMO_CV_FILES = {\n${files.join("\n")}\n};\n`,
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
