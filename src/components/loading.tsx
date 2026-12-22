// The whole screen while a page's data is on its way (the <Suspense>
// fallback of every page): a turning circle and "טוען…" in the middle.
// CSS only, so it turns before any JavaScript has loaded.
export function Loading() {
  return (
    <div className="loading" role="status">
      <span className="loading-ring" aria-hidden="true" />
      <p>טוען…</p>
    </div>
  );
}
