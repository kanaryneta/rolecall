// POST to one of the site's own routes that call Claude or save; what comes
// back, or an Error with a text to show.
export async function postJson(path: string, body: unknown = {}) {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const data = await response?.json().catch(() => null);
  if (!response?.ok || !data) throw new Error(data?.error ?? "אין חיבור כרגע. לנסות שוב בעוד רגע?");
  return data;
}
