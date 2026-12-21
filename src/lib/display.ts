// Accessibility settings from the menu: text size and light / dark display.
// Kept on this device only (localStorage), like a phone's own settings: the
// phone and the computer can differ. The CSS scales every font size by
// --fs, and data-theme picks light or dark (none: follow the device).

export type Theme = "auto" | "light" | "dark";
export type Display = { fs: number; theme: Theme };

export const DISPLAY_KEY = "rolecall-display";
export const DEFAULT_DISPLAY: Display = { fs: 1, theme: "auto" };

export const TEXT_SIZES: { fs: number; label: string; name: string }[] = [
  { fs: 1, label: "א", name: "רגיל" },
  { fs: 1.12, label: "א+", name: "גדול" },
  { fs: 1.25, label: "א++", name: "גדול מאוד" },
];

export const THEMES: { theme: Theme; label: string }[] = [
  { theme: "auto", label: "לפי המכשיר" },
  { theme: "light", label: "בהירה" },
  { theme: "dark", label: "כהה" },
];

// Whatever is stored (old, broken, or edited by hand) becomes a valid setting.
export function parseDisplay(raw: string | null): Display {
  let saved: unknown;
  try {
    saved = raw ? JSON.parse(raw) : null;
  } catch {
    saved = null;
  }
  if (!saved || typeof saved !== "object") return DEFAULT_DISPLAY;
  const { fs, theme } = saved as Record<string, unknown>;
  return {
    fs: TEXT_SIZES.some((t) => t.fs === fs) ? (fs as number) : DEFAULT_DISPLAY.fs,
    theme: THEMES.some((t) => t.theme === theme) ? (theme as Theme) : DEFAULT_DISPLAY.theme,
  };
}

// The bar color of the phone (status bar, Home Screen app) for each display.
export const BAR_COLOR = { light: "#ffffff", dark: "#101a2c" };

// Runs in <head> before the page is drawn, so a chosen size or theme shows
// from the first frame (no flash of the default). Plain JS, kept small: it
// trusts only the values the menu writes.
export const DISPLAY_SCRIPT = `try{var d=JSON.parse(localStorage.getItem(${JSON.stringify(DISPLAY_KEY)})||"{}"),r=document.documentElement;if([${TEXT_SIZES.map((t) => t.fs).join(",")}].indexOf(d.fs)>0)r.style.setProperty("--fs",d.fs);if(d.theme==="light"||d.theme==="dark")r.dataset.theme=d.theme}catch(e){}`;
