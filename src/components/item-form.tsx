"use client";

import { useState, useTransition } from "react";
import {
  deleteAnswer,
  deleteContact,
  deleteCv,
  saveAnswer,
  saveContact,
  saveCv,
  type ActionResult,
} from "@/app/actions";
import { Field, Modal } from "@/components/ui";

// One small form for the toolbox lists: ready answers, CV versions, contacts.

type FieldSpec = { key: string; label: string; type: "text" | "area" | "tel" | "email" | "url" | "select"; options?: string[]; tall?: boolean; practiceOnly?: boolean };

export const ITEM_KINDS = {
  answer: {
    title: "תשובה מוכנה",
    fields: [
      { key: "question", label: "השאלה *", type: "text" },
      { key: "answer", label: "התשובה שלי", type: "area", tall: true },
      { key: "topic", label: "נושא", type: "text", practiceOnly: true },
      { key: "hint", label: "רמז לתרגול", type: "text", practiceOnly: true },
    ],
    save: saveAnswer,
    remove: deleteAnswer,
  },
  cv: {
    title: "גרסת קו״ח",
    fields: [
      { key: "name", label: "שם הגרסה *", type: "text" },
      { key: "forRoles", label: "לאילו משרות", type: "text" },
      { key: "link", label: "קישור לקובץ (Drive, Dropbox…)", type: "url" },
      { key: "notes", label: "מה מיוחד בגרסה הזו", type: "area" },
    ],
    save: saveCv,
    remove: deleteCv,
  },
  contact: {
    title: "איש קשר",
    fields: [
      { key: "name", label: "שם *", type: "text" },
      { key: "org", label: "חברה / חברת השמה", type: "text" },
      { key: "kind", label: "סוג", type: "select", options: ["", "מגייס/ת בחברה", "חברת השמה", "חבר/ה שהפנה", "מנהל/ת מגייס/ת"] },
      { key: "phone", label: "טלפון", type: "tel" },
      { key: "email", label: "מייל", type: "email" },
      { key: "notes", label: "הערות", type: "area" },
    ],
    save: saveContact,
    remove: deleteContact,
  },
} satisfies Record<
  string,
  {
    title: string;
    fields: FieldSpec[];
    save: (id: string | null, input: unknown) => Promise<ActionResult>;
    remove: (id: string) => Promise<unknown>;
  }
>;

export type ItemKind = keyof typeof ITEM_KINDS;

type Props = {
  kind: ItemKind;
  // Only the text fields are edited here (a CV version's file is uploaded in the toolbox).
  item: ({ id: string } & Record<string, unknown>) | null;
  onClose: () => void;
  onDeleted: (kind: ItemKind, name: string) => void;
};

export function ItemForm({ kind, item, onClose, onDeleted }: Props) {
  const spec = ITEM_KINDS[kind];
  const [initial] = useState<Record<string, string>>(() =>
    Object.fromEntries(spec.fields.map((f) => {
      const value = item?.[f.key];
      return [f.key, typeof value === "string" ? value : ""];
    })),
  );
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await spec.save(item?.id ?? null, values);
      if (result.ok) onClose();
      else setErrors(result.errors);
    });
  }

  // Closing without saving asks first, but only if something was changed.
  const mayClose = () =>
    Object.keys(values).every((key) => values[key] === initial[key]) || window.confirm("לסגור בלי לשמור את השינויים?");

  function remove() {
    if (!item) return;
    startTransition(async () => {
      await spec.remove(item.id);
      onClose();
      onDeleted(kind, initial.name ?? "");
    });
  }

  return (
    <Modal onClose={onClose} small sheet mayClose={mayClose}>
      <form onSubmit={submit}>
        <h2>{item ? `עריכה: ${spec.title}` : spec.title}</h2>
        <div className="fg">
          {/* The topic and the hint belong to the questions practiced as cards. */}
          {(spec.fields as FieldSpec[]).filter((f) => !f.practiceOnly || item?.fromInterview).map((f) => {
            const common = {
              className: "input",
              value: values[f.key],
              onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
                setValues((v) => ({ ...v, [f.key]: e.target.value })),
            };
            return (
              <Field key={f.key} label={f.label} error={errors[f.key]} wide={f.type === "area" || f.key === "question"}>
                {f.type === "area" ? (
                  <textarea
                    {...common}
                    style={f.tall ? { minHeight: 220 } : undefined}
                  />
                ) : f.type === "select" ? (
                  <select {...common}>{f.options?.map((o) => <option key={o}>{o}</option>)}</select>
                ) : (
                  <input
                    {...common}
                    type={f.type}
                    required={f.label.endsWith("*")}
                    dir={["tel", "email", "url"].includes(f.type) ? "ltr" : undefined}
                    placeholder={f.type === "url" ? "https://" : undefined}
                  />
                )}
              </Field>
            );
          })}
        </div>
        <div className="foot">
          <button className="btn pri" type="submit" disabled={pending}>שמירה</button>
          <button className="btn" type="button" onClick={() => { if (mayClose()) onClose(); }}>ביטול</button>
          {item && (
            <button className="btn gh danger" type="button" style={{ marginInlineStart: "auto" }} disabled={pending} onClick={remove}>
              מחיקה
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
