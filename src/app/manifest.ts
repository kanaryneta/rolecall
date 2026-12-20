import type { MetadataRoute } from "next";

// Bump after regenerating the icons (scripts/make-icons.mjs). Phones keep an
// installed app's icon by URL, so a new image at the same URL never shows up.
const ICON_VERSION = 1;

// Makes the site installable ("Add to Home Screen"): it opens like an app,
// full screen, from an icon on the phone.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "המשרות שלי",
    short_name: "המשרות שלי",
    description: "מעקב אחרי משרות שהגשתי",
    start_url: "/",
    display: "standalone",
    dir: "rtl",
    lang: "he",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: `/icon-192.png?v=${ICON_VERSION}`, sizes: "192x192", type: "image/png" },
      { src: `/icon-512.png?v=${ICON_VERSION}`, sizes: "512x512", type: "image/png" },
    ],
  };
}
