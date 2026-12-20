import type { Metadata, Viewport } from "next";
import { Heebo } from "next/font/google";
import { RefreshWhenStale } from "@/components/refresh-when-stale";
import "./globals.css";

const heebo = Heebo({ variable: "--font-heebo", subsets: ["hebrew", "latin"], weight: ["400", "500", "700", "800"] });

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
    { media: "(prefers-color-scheme: dark)", color: "#101a2c" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="he" dir="rtl" className={`${heebo.variable} antialiased`}>
      <body>
        {children}
        <RefreshWhenStale />
      </body>
    </html>
  );
}
