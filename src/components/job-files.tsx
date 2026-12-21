"use client";

import { useRef, useState, useTransition } from "react";
import { deleteFile, uploadFile } from "@/app/actions";
import { fileSize, MAX_FILE_BYTES } from "@/lib/files";
import { shortDateTime } from "@/lib/dates";
import type { FileView } from "@/lib/types";

// Uploaded files: "קבצים" in the cheat card (the CV that was sent, the
// posting, a home task). The file of a CV version: src/components/cvs.tsx.
// A click opens the file in a new tab (PDFs and images) or downloads it.

export const fileUrl = (f: FileView) => `/api/files/${f.id}`;

// Uploads one file to a job or a CV version. Returns an error to show, or "".
export async function sendFile(target: { jobId: string } | { cvId: string } | { newCv: "1" }, file: File) {
  if (file.size > MAX_FILE_BYTES) return `${file.name}: גדול מ-4 מ״ב`;
  const form = new FormData();
  for (const [key, value] of Object.entries(target)) form.set(key, value);
  form.set("file", file);
  try {
    const result = await uploadFile(form);
    return result.ok ? "" : `${file.name}: ${result.error}`;
  } catch {
    return `${file.name}: ההעלאה נכשלה`;
  }
}

export function JobFiles({ jobId, files }: { jobId: string; files: FileView[] }) {
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState("");
  const input = useRef<HTMLInputElement>(null);

  function upload(list: FileList | null) {
    const picked = [...(list ?? [])];
    if (input.current) input.current.value = "";
    if (!picked.length) return;
    setMsg(picked.length > 1 ? `מעלה ${picked.length} קבצים…` : "מעלה…");
    startTransition(async () => {
      const errors: string[] = [];
      for (const file of picked) errors.push(await sendFile({ jobId }, file));
      setMsg(errors.filter(Boolean).join(" · "));
    });
  }

  function remove(file: FileView) {
    if (!confirm(`למחוק את ${file.name}?`)) return;
    startTransition(() => deleteFile(file.id));
  }

  return (
    <div className="blk sp" aria-busy={pending}>
      <div className="blk-head">
        <h4>קבצים</h4>
        <button className="btn sm" disabled={pending} onClick={() => input.current?.click()}>
          העלאת קובץ
        </button>
        <input ref={input} type="file" multiple hidden onChange={(e) => upload(e.target.files)} aria-label="העלאת קובץ" />
      </div>
      {files.length > 0 ? (
        <ul className="files">
          {files.map((f) => (
            <li key={f.id}>
              <a href={fileUrl(f)} target="_blank" rel="noopener">{f.name}</a>
              <span className="warn">{fileSize(f.size)} · {shortDateTime(f.createdAt)}</span>
              <button className="btn gh sm danger" disabled={pending} onClick={() => remove(f)} aria-label={`מחיקת ${f.name}`}>×</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="warn">קו״ח שנשלחו, המודעה, מטלת בית… עד 4 מ״ב לקובץ.</p>
      )}
      {msg && <p className="warn">{msg}</p>}
    </div>
  );
}
