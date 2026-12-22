"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { deleteFile } from "@/app/actions";
import type { ItemKind } from "@/components/item-form";
import { fileUrl, sendFile } from "@/components/job-files";
import { Icon, isWebLink } from "@/components/ui";
import { fileKind, fileSize } from "@/lib/files";
import { cvStats } from "@/lib/stats";
import type { FileView, TrackerData } from "@/lib/types";

// The CV page (Neta, 21.12.2026): each version is a card with its first page
// as a small sheet of paper. A tap on the sheet opens the file, or uploads
// one when there is none.

type Cv = TrackerData["cvs"][number];

const ACCEPT = ".pdf,.doc,.docx,.rtf,.odt,image/*";

export function Cvs({ data, editItem }: { data: TrackerData; editItem: (kind: ItemKind, id: string | null) => void }) {
  const upload = useUpload({ newCv: "1" });
  return (
    <>
      <div className="ph">
        <h3>גרסאות קורות חיים</h3>
        <div className="r">
          <button className="btn pri" disabled={upload.pending} onClick={upload.pick}><Icon name="upload" /> העלאת קו״ח</button>
          <button className="btn gh" onClick={() => editItem("cv", null)}>גרסה בלי קובץ</button>
          {upload.input}
        </div>
      </div>
      {upload.msg && <p className="warn" role="status">{upload.msg}</p>}
      {data.cvs.length === 0 ? (
        <p className="warn">אפשר להעלות כאן את קובץ קורות החיים (PDF או Word, עד 4 מ״ב). כל גרסה שמוסיפים כאן מופיעה לבחירה בטופס המשרה, ורואים לכמה משרות נשלחה וכמה מהן התקדמו. ככה יודעים איזו גרסה עובדת.</p>
      ) : (
        <div className="cgrid cvs">
          {data.cvs.map((c) => (
            <CvCard key={c.id} cv={c} stats={cvStats(c.name, data.jobs)} onEdit={() => editItem("cv", c.id)} />
          ))}
        </div>
      )}
    </>
  );
}

// A hidden file input, and what happens to the file picked in it.
function useUpload(target: { cvId: string } | { newCv: "1" }) {
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState("");
  const ref = useRef<HTMLInputElement>(null);

  function upload(list: FileList | null) {
    const picked = list?.[0];
    if (!picked) return;
    setMsg("מעלה…");
    startTransition(async () => {
      const error = await sendFile(target, picked);
      setMsg(error);
      // Only now: emptying the input also empties the list the file is in.
      if (ref.current) ref.current.value = "";
    });
  }
  return {
    pending,
    msg,
    pick: () => ref.current?.click(),
    input: <input ref={ref} type="file" accept={ACCEPT} hidden onChange={(e) => upload(e.target.files)} aria-label="בחירת קובץ קו״ח" />,
  };
}

function CvCard({ cv, stats, onEdit }: { cv: Cv; stats: { sent: number; advanced: number }; onEdit: () => void }) {
  const { file } = cv;
  const upload = useUpload({ cvId: cv.id });
  const [deleting, startDelete] = useTransition();
  const busy = upload.pending || deleting;
  const link = !file && isWebLink(cv.link) ? cv.link : "";
  const roles = cv.forRoles.split(",").map((r) => r.trim()).filter(Boolean);

  function remove() {
    if (file && confirm(`למחוק את ${file.name}?`)) startDelete(() => deleteFile(file.id));
  }

  return (
    <article className="cv" aria-busy={busy}>
      {file ? (
        <a className="cv-page" href={fileUrl(file)} target="_blank" rel="noopener" aria-label={`פתיחת הקובץ ${file.name}`}>
          <FirstPage key={file.createdAt} file={file} />
        </a>
      ) : link ? (
        <a className="cv-page" href={link} target="_blank" rel="noopener noreferrer" aria-label={`פתיחת הקישור של ${cv.name}`}>
          <Sheet kind="קישור" />
        </a>
      ) : (
        <button className="cv-page add" disabled={busy} onClick={upload.pick} aria-label={`העלאת קובץ ל${cv.name}`}>
          <Icon name="upload" /> העלאת קובץ
        </button>
      )}
      {upload.input}

      <div className="cv-info">
        <div className="cv-name">
          <h4>{cv.name}</h4>
          <button className="ib" onClick={onEdit} aria-label={`עריכת ${cv.name}`} title="עריכה"><Icon name="pen" /></button>
        </div>
        {roles.length > 0 && <div className="cv-for">{roles.map((r, i) => <span key={i}>{r}</span>)}</div>}
        {cv.notes && <p>{cv.notes}</p>}
        <div className="cv-did">
          {stats.sent === 0 ? (
            <span className="warn">עוד לא נשלחה</span>
          ) : (
            <>
              <b>{stats.advanced}</b> מתוך <b>{stats.sent}</b> התקדמו
              <span className="track" aria-hidden="true"><i style={{ width: `${(100 * stats.advanced) / stats.sent}%` }} /></span>
            </>
          )}
        </div>
        {(file || link) && (
          <div className="cv-file">
            <span title={file ? `${file.name} · ${fileSize(file.size)}` : undefined}>{file ? <bdi>{file.name}</bdi> : "קישור לקובץ"}</span>
            <button className="ib" disabled={busy} onClick={upload.pick} aria-label={file ? "החלפת הקובץ" : "העלאת קובץ"} title={file ? "החלפת הקובץ" : "העלאת קובץ"}><Icon name="upload" /></button>
            {file && <button className="ib danger" disabled={busy} onClick={remove} aria-label={`מחיקת ${file.name}`} title="מחיקת הקובץ"><Icon name="trash" /></button>}
          </div>
        )}
        {upload.msg && <span className="warn" role="status">{upload.msg}</span>}
      </div>
    </article>
  );
}

// Safari (every browser on an iPhone too) shows a PDF's first page in an
// <img>. Others can't, so they don't even try: it would download the file.
const noChanges = () => () => {};
const useShowsPdf = () => useSyncExternalStore(noChanges, () => navigator.vendor.startsWith("Apple"), () => false);

// Files already downloaded, in this page's memory only: the server says
// no-store, so a private CV is never left on a shared computer, but without
// this it was downloaded again on every visit to the page. By file id; a
// replaced file keeps its id and gets a new version.
const previews = new Map<string, { version: string; url: string }>();
const savedPreview = (file: FileView) => {
  const saved = previews.get(file.id);
  return saved?.version === file.createdAt ? saved.url : null;
};

async function loadPreview(file: FileView) {
  // The address changes when the file is replaced.
  const response = await fetch(`${fileUrl(file)}?v=${encodeURIComponent(file.createdAt)}`);
  if (!response.ok) throw new Error(`Preview: ${response.status}`);
  const blob = await response.blob();
  const already = savedPreview(file);
  if (already) return already;
  const old = previews.get(file.id);
  if (old) URL.revokeObjectURL(old.url);
  const url = URL.createObjectURL(blob);
  previews.set(file.id, { version: file.createdAt, url });
  return url;
}

// The file's first page, over a drawn sheet that shows until it loads, and
// stays if it can't.
function FirstPage({ file }: { file: FileView }) {
  const pdf = useShowsPdf() && file.type === "application/pdf";
  const image = /^image\/(png|jpeg|gif|webp)$/.test(file.type);
  const shows = pdf || image;
  const [url, setUrl] = useState(() => savedPreview(file));
  const [state, setState] = useState<"loading" | "shown" | "failed">("loading");

  useEffect(() => {
    if (!shows || url) return;
    let live = true;
    loadPreview(file).then(
      (loaded) => live && setUrl(loaded),
      () => live && setState("failed"),
    );
    return () => {
      live = false;
    };
  }, [shows, url, file]);

  return (
    <>
      <Sheet kind={fileKind(file.name, file.type)} />
      {shows && url && state !== "failed" && (
        // eslint-disable-next-line @next/next/no-img-element -- a private file, not for Next's image cache
        <img src={url} alt="" className={state === "shown" ? "on" : undefined} onLoad={() => setState("shown")} onError={() => setState("failed")} />
      )}
    </>
  );
}

function Sheet({ kind }: { kind: string }) {
  return (
    <>
      <span className="cv-lines" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</span>
      <span className="cv-kind">{kind}</span>
    </>
  );
}
