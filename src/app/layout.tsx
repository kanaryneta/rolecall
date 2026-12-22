import type { Metadata, Viewport } from "next";
import { Heebo } from "next/font/google";
import { PullToRefresh } from "@/components/pull-refresh";
import { RefreshWhenStale } from "@/components/refresh-when-stale";
import { DISPLAY_SCRIPT } from "@/lib/display";
import { launchImages } from "@/lib/launch-screens";
import "./globals.css";

const heebo = Heebo({ variable: "--font-heebo", subsets: ["hebrew", "latin"], weight: ["400", "500", "700", "800"] });

export const metadata: Metadata = {
  title: "RoleCall",
  description: "מעקב אחרי משרות שהגשתי: סטטוס, מגייסים, ודף שליפה כשמתקשרים",
  // Opens without Safari's address bar when added to the iPhone Home Screen.
  appleWebApp: { capable: true, title: "RoleCall", statusBarStyle: "default", startupImage: launchImages },
  // Next.js writes only the newer name of this tag; iPhone needs this one for the launch pictures.
  other: { "apple-mobile-web-app-capable": "yes" },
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
    // The script sets the text size and theme chosen in the menu before the
    // first frame, so <html> differs from the server's: hence the warning off.
    <html lang="he" dir="rtl" className={`${heebo.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: DISPLAY_SCRIPT }} />
      </head>
      <body>
        {children}
        <RefreshWhenStale />
        <PullToRefresh />
      </body>
    </html>
  );
}
