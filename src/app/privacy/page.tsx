import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { GUEST_DAYS } from "@/lib/demo-data";

export const metadata: Metadata = { title: "פרטיות · RoleCall" };

// /privacy: what the site keeps, who else sees it, and how to delete it all.
// Open to everyone (also before signing up). Plain words, and only what the
// code really does: keep it in step when that changes. A personal project,
// not a legal document.
export default function PrivacyPage() {
  return (
    <>
      <header className="band top">
        <div className="wrap">
          <h1><Logo /> RoleCall</h1>
          <div className="acts">
            <Link className="btn" href="/">חזרה לאתר</Link>
          </div>
        </div>
      </header>

      <main className="band">
        <article className="wrap prose">
          <h2>פרטיות ומחיקת חשבון</h2>
          <p className="lead">
            RoleCall הוא פרויקט אישי לניהול חיפוש עבודה. כל מה שכותבים בו נשמר בשביל דבר אחד: שיהיה לך מסודר.
            לא מוכרים, לא מפרסמים ולא משתפים את המידע עם אף אחד לשום מטרה אחרת.
          </p>

          <h3>מה נשמר</h3>
          <ul>
            <li>פרטי החשבון: שם, מייל, שם משתמש, והסיסמה בצורה מוצפנת (אי אפשר לקרוא אותה, גם לא אני).</li>
            <li>מה שכותבים ומעלים: משרות, ציר הזמן שלהן, אנשי קשר, תשובות לראיונות, גרסאות קורות חיים וקבצים.</li>
            <li>מתי נכנסת לאחרונה, כדי לספור כמה אנשים משתמשים באתר בכל יום. נשמר רק המספר הכללי, בלי היסטוריה של כל אחד.</li>
            <li>
              בדפדפן עצמו: עוגייה אחת של הכניסה לחשבון, והגדרות התצוגה (גודל טקסט, בהיר או כהה).
              אין עוגיות פרסום ואין כלי מעקב.
            </li>
          </ul>

          <h3>מי עוד רואה</h3>
          <ul>
            <li>
              אני, כמנהלת האתר, רואה רשימת משתמשים: שם, שם משתמש, מייל ותאריך הרשמה.
              המשרות ושאר התוכן שלך לא מוצגים לי באתר. יש לי גישה טכנית למסד הנתונים כדי לתחזק אותו,
              ואני לא נכנסת לתוכן של אחרים.
            </li>
            <li>
              כשלוחצים על כפתור של Claude (מילוי ממודעה, הכנה לראיון, מחקר, טיוטת מייל, העוזרת), הטקסט הרלוונטי
              נשלח ל־Anthropic, החברה של Claude, כדי לקבל תשובה. מספר הטלפון והמייל של אנשי הקשר לא נשלחים
              אף פעם. למחקר על חברה נשלחים רק שם החברה והתפקיד.
            </li>
            <li>
              השירותים שהאתר רץ עליהם: Vercel (האתר), Neon (מסד הנתונים, בשרתים בארצות הברית), Google (אם נכנסים
              עם Google) ו־Gmail (מיילים של אישור הרשמה ואיפוס סיסמה).
            </li>
            <li>כשכותבים משוב, הוא מגיע אליי במייל עם השם והמייל שלך, כדי שאוכל לענות.</li>
          </ul>

          <h3>מחיקה</h3>
          <ul>
            <li>
              מוחקים את החשבון ב&quot;החשבון שלי&quot;, למטה ב&quot;מחיקת החשבון&quot;. החשבון וכל מה שבו נמחקים
              מיד ולתמיד, ואי אפשר לשחזר. כדאי לשמור קודם עותק ב&quot;ייצוא לאקסל&quot;.
            </li>
            <li>חשבון אורח (כניסה לדמו) נמחק לבד, עם כל מה שבו, אחרי {GUEST_DAYS} ימים.</li>
          </ul>

          <h3>שאלות</h3>
          <p>
            אפשר לכתוב לי דרך &quot;מצאתם תקלה או רוצים לתת משוב?&quot; בתחתית האתר, או בתפריט בטלפון.
          </p>
        </article>
      </main>
    </>
  );
}
