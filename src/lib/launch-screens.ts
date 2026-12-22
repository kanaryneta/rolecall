// iPhone shows its own white screen while the Home Screen app starts, before
// the site can draw anything. Only a picture made for the exact screen size
// replaces it. scripts/make-launch-screens.mjs draws them, looking like
// src/components/loading.tsx, so the still circle simply starts turning.

export const LAUNCH_THEMES = ["light", "dark"] as const;

// Width, height and pixel ratio of each iPhone screen, and its status bar:
// the page starts under it, so its middle is a little lower.
export const LAUNCH_SCREENS = [
  { w: 440, h: 956, dpr: 3, bar: 62 }, // 16/17 Pro Max
  { w: 402, h: 874, dpr: 3, bar: 62 }, // 16/17 Pro, 17
  { w: 420, h: 912, dpr: 3, bar: 68 }, // Air
  { w: 430, h: 932, dpr: 3, bar: 59 }, // 14 Pro Max, 15/16 Plus
  { w: 393, h: 852, dpr: 3, bar: 59 }, // 14 Pro, 15, 16
  { w: 428, h: 926, dpr: 3, bar: 47 }, // 12/13 Pro Max, 14 Plus
  { w: 390, h: 844, dpr: 3, bar: 47 }, // 12, 13, 14
  { w: 375, h: 812, dpr: 3, bar: 50 }, // X, 11 Pro, 12/13 mini
  { w: 414, h: 896, dpr: 3, bar: 44 }, // 11 Pro Max
  { w: 414, h: 896, dpr: 2, bar: 48 }, // XR, 11
  { w: 375, h: 667, dpr: 2, bar: 20 }, // SE
];

export const launchFile = (s: { w: number; h: number; dpr: number }, theme: string) =>
  `/launch/${s.w * s.dpr}x${s.h * s.dpr}-${theme}.png`;

export const launchImages = LAUNCH_SCREENS.flatMap((s) =>
  LAUNCH_THEMES.map((theme) => ({
    url: launchFile(s, theme),
    media: `(device-width: ${s.w}px) and (device-height: ${s.h}px) and (-webkit-device-pixel-ratio: ${s.dpr}) and (orientation: portrait) and (prefers-color-scheme: ${theme})`,
  })),
);
