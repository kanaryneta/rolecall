"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { contactHue, groupByLetter, initials, SEARCH_ABOVE, sortContacts, type ContactOrder } from "@/lib/contacts";
import { relativeDay, todayInIsrael, type Day } from "@/lib/dates";
import { telLink, whatsappLink } from "@/lib/phone";
import { contactMatches, jobsOfContact } from "@/lib/search";
import type { ContactView, JobView, TrackerData } from "@/lib/types";
import type { ItemKind } from "@/components/item-form";
import { Icon, WhatsAppIcon } from "@/components/ui";

// The contacts page, like a phone's contacts (Neta, 21.12.2026): by letter or
// by last edited, a call button on each row, and a tap on the row opens its
// details under it. Only an open row has the pen (by the name) and WhatsApp
// (by the call button), so the list itself stays calm.

// The order she chose, kept on the device.
const ORDER_KEY = "contacts-order";

type Props = {
  data: TrackerData;
  today: Day;
  openJob: (id: string) => void;
  editItem: (kind: ItemKind, id: string | null) => void;
};

export function Contacts({ data, today, openJob, editItem }: Props) {
  const [order, setOrder] = useState<ContactOrder>("name");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the browser's storage once
      if (localStorage.getItem(ORDER_KEY) === "recent") setOrder("recent");
    } catch {}
  }, []);
  function choose(next: ContactOrder) {
    setOrder(next);
    try {
      localStorage.setItem(ORDER_KEY, next);
    } catch {}
  }

  const searchable = data.contacts.length > SEARCH_ABOVE;
  const shown = searchable && query.trim() ? data.contacts.filter((c) => contactMatches(c, query)) : data.contacts;
  const orderLabel = (o: ContactOrder) => (o === "recent" ? "עודכן לאחרונה" : "לפי א׳–ב׳");
  const other: ContactOrder = order === "recent" ? "name" : "recent";

  const rows = (contacts: ContactView[]) => (
    <ul className="ct">
      {contacts.map((c) => (
        <ContactRow
          key={c.id}
          contact={c}
          jobs={jobsOfContact(c, data.jobs)}
          when={order === "recent" ? relativeDay(todayInIsrael(new Date(c.updatedAt)), today) : ""}
          open={openId === c.id}
          onToggle={() => setOpenId(openId === c.id ? null : c.id)}
          openJob={openJob}
          onEdit={() => editItem("contact", c.id)}
        />
      ))}
    </ul>
  );

  return (
    <section className="box contacts">
      <div className="ph">
        <h3>אנשי קשר</h3>
        <button className="ct-add" aria-label="איש קשר חדש" title="איש קשר חדש" onClick={() => editItem("contact", null)}><Icon name="plus" /></button>
      </div>
      {searchable && (
        <div className="ct-find">
          <Icon name="search" />
          <input className="input" type="search" autoComplete="off" enterKeyHint="search" placeholder="שם, חברה או מספר" aria-label="חיפוש באנשי הקשר"
            value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      )}
      {data.contacts.length > 1 && (
        <button className="ct-sort" aria-label={`הסדר: ${orderLabel(order)}. להחליף: ${orderLabel(other)}`} title={`להחליף: ${orderLabel(other)}`} onClick={() => choose(other)}>
          <Icon name="sort" /> {orderLabel(order)}
        </button>
      )}
      {data.contacts.length === 0 ? (
        <p className="warn">
          כאן יהיו המגייסים, חברות ההשמה והמפנים. משרה מקושרת לאיש קשר כשהשם או הטלפון שלו מופיעים בשדה &quot;מגייס/ת&quot; של המשרה.
          מתקשר/ת מגייס/ת מחברת השמה? החיפוש בעמוד המשרות ימצא אותו/ה ויראה את כל המשרות שהציע/ה.
        </p>
      ) : shown.length === 0 ? (
        <p className="warn" role="status">לא נמצא איש קשר שמתאים לחיפוש.</p>
      ) : order === "recent" ? (
        rows(sortContacts(shown, "recent"))
      ) : (
        groupByLetter(shown).map((g) => (
          <div key={g.letter}>
            <h4 className="ct-letter">{g.letter}</h4>
            {rows(g.contacts)}
          </div>
        ))
      )}
    </section>
  );
}

function ContactRow({ contact: c, jobs, when, open, onToggle, openJob, onEdit }: {
  contact: ContactView;
  jobs: JobView[];
  when: string;
  open: boolean;
  onToggle: () => void;
  openJob: (id: string) => void;
  onEdit: () => void;
}) {
  const whatsapp = whatsappLink(c.phone);
  const about = [c.org, c.kind].filter(Boolean).join(" · ");
  return (
    <li>
      <div className="ct-row">
        {/* The name's button covers all of ct-main (::after), and the pen lies
            on top of it: a button can't be inside another one. */}
        <div className="ct-main">
          <span className="ct-pic" style={{ "--h": contactHue(c.name) } as CSSProperties} aria-hidden="true">{initials(c.name)}</span>
          <span className="ct-txt">
            <span className="ct-name">
              <button aria-expanded={open} onClick={onToggle}>{c.name}</button>
              {open && (
                <button className="ib ct-edit" onClick={onEdit} aria-label={`עריכת ${c.name}`} title="עריכה">
                  <Icon name="pen" />
                </button>
              )}
            </span>
            {about && <small>{about}</small>}
          </span>
          {when && !open && <span className="ct-when">{when}</span>}
        </div>
        {open && whatsapp && (
          <a className="ct-call" href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`וואטסאפ אל ${c.name}`} title="וואטסאפ">
            <WhatsAppIcon />
          </a>
        )}
        {c.phone && (
          <a className="ct-call" href={telLink(c.phone)} aria-label={`חיוג אל ${c.name}`} title="חיוג">
            <Icon name="phone" />
          </a>
        )}
      </div>
      {open && (
        <div className="ct-more">
          <dl>
            {c.phone && <div><dt>טלפון</dt><dd><a href={telLink(c.phone)} dir="ltr">{c.phone}</a></dd></div>}
            {c.email && <div><dt>מייל</dt><dd><a href={`mailto:${c.email}`} dir="ltr">{c.email}</a></dd></div>}
            {c.notes && <div><dt>הערות</dt><dd>{c.notes}</dd></div>}
            <div>
              <dt>משרות</dt>
              <dd>
                {jobs.length ? (
                  <span className="jb">
                    {jobs.map((j) => (
                      <button key={j.id} className="btn" onClick={() => openJob(j.id)}>{[j.company, j.role].filter(Boolean).join(" · ")}</button>
                    ))}
                  </span>
                ) : (
                  "אין עדיין משרות מקושרות"
                )}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </li>
  );
}
