// The whole screen while a page's data is on its way (the <Suspense>
// fallback of every page): a turning circle and "טוען…" in the middle.
// CSS only, so it turns before any JavaScript has loaded.

// Safari keeps the screen white while a page is still arriving, until it has
// about 200 characters of text: a circle and one word are not enough, and the
// iPhone app opened on white (measured 22.12.2026). This text is never seen
// or read aloud; it only gets the loading screen drawn. Don't remove it.
const ENOUGH_FOR_SAFARI = "טוען את המשרות ".repeat(20);

export function Loading() {
  return (
    <div className="loading" role="status">
      <span className="loading-ring" aria-hidden="true" />
      <p>טוען…</p>
      <span className="loading-fill" aria-hidden="true">{ENOUGH_FOR_SAFARI}</span>
    </div>
  );
}
