"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { splitAnswers } from "@/lib/answers";
import { postJson } from "@/lib/post-json";
import { countOf, topicsOf } from "@/lib/practice";
import { textMatches } from "@/lib/search";
import type { TrackerData } from "@/lib/types";
import { useChoices } from "@/components/choices";
import type { ItemKind } from "@/components/item-form";
import { QuestionList } from "@/components/sections";
import { Slide } from "@/components/slide";
import { Icon } from "@/components/ui";

// "שאלות מהראיונות": what practice interviews asked (and the new questions of
// the practice cards), to search and read. By topic, as small cards or as a
// list; a topic opens its questions. Practicing them is in practice.tsx.

// How many topics show before "לכל הנושאים": 3 rows of 3, or a short list.
const FIRST = { grid: 9, list: 6 };

export function PracticeQuestions({ data, editItem, notify }: {
  data: TrackerData;
  editItem: (kind: ItemKind, id: string | null) => void;
  notify: (text: string, undo?: () => void) => void;
}) {
  const router = useRouter();
  const { choices, choose } = useChoices();
  const view = choices["topics-view"] ?? "grid";
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [sorting, setSorting] = useState(false);
  const { practice } = splitAnswers(data.answers);
  if (practice.length === 0) return null;

  const topics = topicsOf(practice);
  // The last question of the open topic was moved or deleted: back to the topics.
  const topic = topics.find((t) => t.name === open);
  const found = query.trim() ? practice.filter((a) => textMatches([a.question, a.answer, a.topic], query)) : null;
  const unsorted = practice.some((a) => !a.topic);

  async function sort() {
    setSorting(true);
    try {
      await postJson("/api/practice/topics");
      router.refresh();
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setSorting(false);
    }
  }

  return (
    <section aria-labelledby="practice-title">
      <div className="prep-head">
        <h3 className="prep-h" id="practice-title">שאלות מהראיונות</h3>
        {!found && !topic && (
          <Slide className="view" role="group" aria-label="תצוגה">
            <button type="button" aria-pressed={view === "grid"} onClick={() => choose("topics-view", "grid")} title="קוביות" aria-label="קוביות"><Icon name="grid" /></button>
            <button type="button" aria-pressed={view === "list"} onClick={() => choose("topics-view", "list")} title="רשימה" aria-label="רשימה"><Icon name="rows" /></button>
          </Slide>
        )}
      </div>
      <div className="q-find">
        <Icon name="search" />
        <input type="search" autoComplete="off" enterKeyHint="search" placeholder="חיפוש שאלה או נושא" aria-label="חיפוש שאלה או נושא" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {found ? (
        found.length ? (
          <div className="box"><QuestionList answers={found} editItem={editItem} notify={notify} /></div>
        ) : (
          <p className="warn">לא נמצאה שאלה כזו. אפשר לנסות מילה קצרה יותר.</p>
        )
      ) : topic ? (
        <>
          <button className="t-back" onClick={() => setOpen(null)}><Icon name="chevron" /> <span>{topic.name || "בלי נושא"}</span></button>
          <div className="box"><QuestionList answers={topic.questions} editItem={editItem} notify={notify} /></div>
        </>
      ) : (
        <>
          <div className={`topics ${view}`}>
            {topics.slice(0, all ? undefined : FIRST[view]).map((t) => (
              <button key={t.name} onClick={() => setOpen(t.name)}>
                <b>{t.name || "בלי נושא"}</b>
                <span>{countOf(t.questions.length)}</span>
              </button>
            ))}
          </div>
          {topics.length > FIRST[view] && <button className="btn gh more-b" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "להציג פחות" : `לכל ${topics.length} הנושאים`}</button>}
          {unsorted && (
            <p className="t-sort">
              <span className="warn">לחלק מהשאלות אין עדיין נושא ורמז.</span>
              <button className="btn sm" disabled={sorting} onClick={sort}>{sorting ? "מסדר…" : "לסדר לפי נושאים"}</button>
            </p>
          )}
        </>
      )}
    </section>
  );
}
