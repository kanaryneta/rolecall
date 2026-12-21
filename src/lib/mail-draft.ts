// "טיוטת מייל" → the device's mail app (Mail on the iPhone, Outlook or Mail
// on a computer), with the draft already in it, through a mailto: link.
// Claude writes the subject on the first line ("נושא: ..."); the rest is
// the body.

const SUBJECT = /^\s*נושא\s*:\s*(.*)$/;

export function splitDraft(draft: string) {
  const lines = draft.replace(/\r\n/g, "\n").split("\n");
  const first = lines.findIndex((l) => l.trim());
  const match = first === -1 ? null : SUBJECT.exec(lines[first]);
  if (!match) return { subject: "", body: draft.trim() };
  return { subject: match[1].trim(), body: lines.slice(first + 1).join("\n").trim() };
}

// Line breaks as CRLF, as mailto: links expect (RFC 6068).
const encode = (value: string) => encodeURIComponent(value.replace(/\r?\n/g, "\r\n"));

export function mailtoLink(draft: string, to = "") {
  const { subject, body } = splitDraft(draft);
  const params = [subject && `subject=${encode(subject)}`, body && `body=${encode(body)}`].filter(Boolean);
  return `mailto:${encodeURIComponent(to.trim()).replace(/%40/g, "@")}${params.length ? `?${params.join("&")}` : ""}`;
}
