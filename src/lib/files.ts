// Files kept with a job: limits, and how a file is sent back to the browser.
// Pure functions (tested in files.test.ts); the upload is `uploadFile` in
// src/app/actions.ts, the download is src/app/api/files/[id]/route.ts.

// Vercel takes requests up to 4.5 MB, and the form adds a little around the file.
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_FILES_PER_JOB = 30;

// Opened in the browser's own viewer. Anything else (Word, HTML, SVG…) is
// downloaded, so a file can never run as a page of this site.
const VIEWABLE = new Set(["application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp", "text/plain"]);

export function isViewable(type: string) {
  return VIEWABLE.has(type);
}

// What a file is, in a word for its picture: "PDF", "Word", "תמונה", or the
// name's ending.
export function fileKind(name: string, type: string) {
  if (type === "application/pdf") return "PDF";
  if (type.startsWith("image/")) return "תמונה";
  const ending = name.match(/\.([a-z0-9]{1,5})$/i)?.[1] ?? "";
  if (/^(docx?|rtf|odt)$/i.test(ending)) return "Word";
  return ending.toUpperCase() || "קובץ";
}

// The name as the person sees it: no folders, no control characters, capped.
export function cleanFileName(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "";
  const clean = base.replace(/[\u0000-\u001f\u007f"]/g, "").trim().slice(-200);
  return clean || "קובץ";
}

// RFC 6266: a plain-ASCII fallback, and the real (Hebrew) name in filename*.
export function contentDisposition(name: string, inline: boolean) {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/[\\"]/g, "_");
  return `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

// A new CV version made from an uploaded file is named after the file
// ("קו״ח פיתוח.pdf" → "קו״ח פיתוח"), with a number if that name is taken.
export function cvNameFromFile(fileName: string, taken: string[]) {
  const base = cleanFileName(fileName).replace(/\.[^.]{1,6}$/, "").trim().slice(0, 190) || "קורות חיים";
  const names = new Set(taken);
  if (!names.has(base)) return base;
  for (let n = 2; ; n++) if (!names.has(`${base} (${n})`)) return `${base} (${n})`;
}

export function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} בתים`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} ק״ב`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} מ״ב`;
}
