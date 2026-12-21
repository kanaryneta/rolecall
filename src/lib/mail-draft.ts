// "טיוטת מייל" → the device's mail app (Mail on the iPhone, Outlook or Mail
// on a computer), with the draft already in it, through a mailto: link.
// Claude writes the subject on the first line ("נושא: ..."); the rest is
// the body.

const SUBJECT = /^\s*נושא\s*:\s*(.*)$/;

// The email from its subject line on. Claude is asked to write only the
// email, but once it wrote a paragraph explaining itself before it (Neta's
// iPhone, 21.12.2026), which then went into the email. With no subject line,
// the text as it is.
export function draftOnly(text: string) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const at = lines.findIndex((l) => SUBJECT.test(l));
  return (at === -1 ? text : lines.slice(at).join("\n")).trim();
}

export function splitDraft(draft: string) {
  const lines = draftOnly(draft).split("\n");
  const match = SUBJECT.exec(lines[0]);
  if (!match) return { subject: "", body: lines.join("\n").trim() };
  return { subject: match[1].trim(), body: lines.slice(1).join("\n").trim() };
}

// Line breaks as CRLF, as mailto: links expect (RFC 6068).
const encode = (value: string) => encodeURIComponent(value.replace(/\r?\n/g, "\r\n"));

export function mailtoLink(draft: string, to = "") {
  const { subject, body } = splitDraft(draft);
  const params = [subject && `subject=${encode(subject)}`, body && `body=${encode(body)}`].filter(Boolean);
  return `mailto:${encodeURIComponent(to.trim()).replace(/%40/g, "@")}${params.length ? `?${params.join("&")}` : ""}`;
}
