import type { Metadata, Viewport } from "next";
import { Frank_Ruhl_Libre, Heebo } from "next/font/google";
import { RefreshWhenStale } from "@/components/refresh-when-stale";
import "./globals.css";

const heebo = Heebo({ variable: "--font-heebo", subsets: ["hebrew", "latin"] });
const serif = Frank_Ruhl_Libre({ variable: "--font-serif", subsets: ["hebrew", "latin"], weight: ["500", "700"] });

export const metadata: Metadata = {
  title: "המשרות שלי",
  description: "מעקב אחרי משרות שהגשתי: סטטוס, מגייסים, ודף שליפה כשמתקשרים",
  // Opens without Safari's address bar when added to the iPhone Home Screen.
  appleWebApp: { capable: true, title: "המשרות שלי", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#10191e" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="he" dir="rtl" className={`${heebo.variable} ${serif.variable} antialiased`}>
      <body>
        {children}
        <RefreshWhenStale />
      </body>
    </html>
  );
}
