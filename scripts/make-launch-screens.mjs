// Draws the iPhone launch pictures into public/launch, with Chrome:
//   node scripts/make-launch-screens.mjs
// Run it again after changing .loading in globals.css or the list of screens
// in src/lib/launch-screens.ts.
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import sharp from "sharp";
import { LAUNCH_SCREENS, LAUNCH_THEMES, launchFile } from "../src/lib/launch-screens.ts";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
// --bg, --mut, --line2 and --hi of globals.css.
const COLORS = {
  light: { bg: "#f8fafc", mut: "#64748b", line: "#cbd5e1", hi: "#0066e0" },
  dark: { bg: "#0b1220", mut: "#94a3b8", line: "#334160", hi: "#6aa8ff" },
};
const run = promisify(execFile);
const out = fileURLToPath(new URL("../public", import.meta.url));
await mkdir(join(out, "launch"), { recursive: true });
const tmp = await mkdtemp(join(tmpdir(), "launch-"));

// The circle and the word once per theme and pixel ratio; sharp then places
// them on a plain background of each screen's size.
const SIZE = 200;
for (const theme of LAUNCH_THEMES) {
  const c = COLORS[theme];
  for (const dpr of new Set(LAUNCH_SCREENS.map((s) => s.dpr))) {
    const html = join(tmp, "a.html");
    const shot = join(tmp, "a.png");
    await writeFile(html, `<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Heebo:wght@700&display=block">
<style>body{margin:0;width:${SIZE}px;height:${SIZE}px;background:${c.bg};display:grid;place-content:center;justify-items:center;gap:16px;font:700 18px/1.55 Heebo;color:${c.mut}}
i{box-sizing:border-box;width:48px;height:48px;border-radius:99px;border:5px solid ${c.line};border-top-color:${c.hi}}p{margin:0}</style><i></i><p>טוען…</p>`);
    await run(CHROME, ["--headless", `--user-data-dir=${join(tmp, "p")}`, "--hide-scrollbars", `--force-device-scale-factor=${dpr}`,
      `--window-size=600,600`, "--virtual-time-budget=8000", `--screenshot=${shot}`, pathToFileURL(html).href], { timeout: 40000 });
    // Right to left: the box sits at the window's right edge.
    const px = SIZE * dpr;
    const mark = await sharp(shot).extract({ left: 600 * dpr - px, top: 0, width: px, height: px }).toBuffer();
    for (const s of LAUNCH_SCREENS.filter((x) => x.dpr === dpr)) {
      const width = s.w * dpr;
      const height = s.h * dpr;
      await sharp({ create: { width, height, channels: 3, background: c.bg } })
        .composite([{ input: mark, left: Math.round((width - px) / 2), top: Math.round((height + s.bar * dpr - px) / 2) }])
        .png({ palette: true })
        .toFile(join(out, launchFile(s, theme)));
    }
  }
}
await rm(tmp, { recursive: true });
console.log("Launch pictures written");
