// On a phone, a window that came up from the bottom closes with a swipe down
// (from semel-web): it follows the finger, and on letting go it either leaves
// (far enough, or a quick flick) or springs back. When its content is
// scrolled, the swipe scrolls as usual; from the top, it moves the window.
// mayClose: asked before it leaves (unsaved changes); on "no" it springs back.
export function sheetSwipe(sheet: HTMLDialogElement, mayClose: () => boolean): () => void {
  let x0 = 0;
  let y0 = 0;
  let dy = 0;
  let watching = false;
  let dragging = false;
  let speed = 0;
  let last = { y: 0, t: 0 };

  // The same width as "On a phone, a dialog..." in globals.css.
  const isSheet = () => matchMedia("(max-width: 600px)").matches;
  // Something between the finger and the window is scrolled down: it scrolls back first.
  const scrolled = (from: EventTarget | null) => {
    for (let el = from as Element | null; el; el = el.parentElement) {
      if (el.scrollTop > 0) return true;
      if (el === sheet) return false;
    }
    return false;
  };
  // In the field being typed in, a drag moves the cursor or selects text.
  const typing = (target: EventTarget | null) =>
    target === document.activeElement && (target as Element).matches("input, textarea");
  const move = (px: number) => {
    sheet.style.transform = px ? `translateY(${px}px)` : "";
    sheet.style.setProperty("--away", String(Math.min(1, px / sheet.offsetHeight)));
  };

  const start = (e: TouchEvent) => {
    const t = e.touches[0];
    // A touch on the dark part above the window is not a swipe of it.
    const inside = t.clientY >= sheet.getBoundingClientRect().top;
    if (dragging) move(0); // a second finger: back to its place
    watching = e.touches.length === 1 && inside && isSheet() && !typing(e.target) && !scrolled(e.target);
    dragging = false;
    dy = 0;
    speed = 0;
    x0 = t.clientX;
    y0 = t.clientY;
    last = { y: t.clientY, t: e.timeStamp };
  };
  const moving = (e: TouchEvent) => {
    if (!watching) return;
    const t = e.touches[0];
    dy = t.clientY - y0;
    if (!dragging) {
      // Decided on the first movement: down moves the window, anything else is a scroll or a tap.
      if (!dy && t.clientX === x0) return;
      if (dy <= Math.abs(t.clientX - x0) || !e.cancelable) {
        watching = false;
        return;
      }
      dragging = true;
      sheet.style.transition = "none";
    }
    e.preventDefault();
    const dt = e.timeStamp - last.t;
    if (dt > 0) speed = (t.clientY - last.y) / dt;
    last = { y: t.clientY, t: e.timeStamp };
    move(Math.max(0, dy));
  };
  const end = (e: TouchEvent) => {
    watching = false;
    if (!dragging) return;
    dragging = false;
    // Held still before letting go: not a flick.
    if (e.timeStamp - last.t > 80) speed = 0;
    const far = dy > sheet.offsetHeight * 0.3 || (speed > 0.5 && dy > 24);
    const leaves = e.type === "touchend" && far && mayClose();
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    sheet.style.transition = calm ? "none" : "transform .24s cubic-bezier(.2, .8, .2, 1)";
    move(leaves ? sheet.offsetHeight : 0);
    if (leaves) setTimeout(() => sheet.close(), calm ? 0 : 200);
  };

  sheet.addEventListener("touchstart", start, { passive: true });
  sheet.addEventListener("touchmove", moving, { passive: false });
  sheet.addEventListener("touchend", end);
  sheet.addEventListener("touchcancel", end);
  return () => {
    sheet.removeEventListener("touchstart", start);
    sheet.removeEventListener("touchmove", moving);
    sheet.removeEventListener("touchend", end);
    sheet.removeEventListener("touchcancel", end);
  };
}
