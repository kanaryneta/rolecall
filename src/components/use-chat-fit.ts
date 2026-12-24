import { useEffect, type RefObject } from "react";

// On a phone a chat fills the screen (the assistant, the practice interview).
// The keyboard doesn't shrink the page on an iPhone, it covers it: the chat
// follows the part still visible (visualViewport), so the box to type in
// stays above the keyboard. The page behind it doesn't scroll meanwhile.
// toEnd: keep the newest message in sight (not while reading a feedback).
export function useChatFit(open: boolean, panelRef: RefObject<HTMLElement | null>, logRef: RefObject<HTMLElement | null>, toEnd: boolean) {
  useEffect(() => {
    const panel = panelRef.current;
    const vv = window.visualViewport;
    if (!open || !panel || !vv || !matchMedia("(max-width: 760px)").matches) return;
    // The screen's full height, to tell when the keyboard is open. Not
    // window.innerHeight: on an iPhone it shrinks with the keyboard too.
    let full = Math.max(document.documentElement.clientHeight, vv.height);

    // As the keyboard opens, an iPhone also slides the whole screen up to
    // bring the box above it. The chat makes room by itself, so the two moves
    // collided and the conversation jumped down and slid back (24.12.2026).
    // Safari doesn't slide for a field that can't be seen (WebKit r256378), so
    // the text field (not the frame around it) is transparent from the tap
    // until the chat has made room. The timer is for no keyboard on screen.
    let hidden: HTMLElement | null = null;
    let timer = 0;
    const show = () => {
      clearTimeout(timer);
      if (hidden) hidden.style.opacity = "";
      hidden = null;
    };
    const hide = (e: Event) => {
      const field = e.target;
      const keyboardOpen = vv.height < full - 120;
      if (!(field instanceof HTMLTextAreaElement) || keyboardOpen) return;
      hidden = field;
      field.style.opacity = "0";
      clearTimeout(timer);
      timer = window.setTimeout(show, 600);
    };
    // mousedown comes just before the focus of a tap.
    panel.addEventListener("mousedown", hide);
    panel.addEventListener("focusin", hide);

    const fit = () => {
      full = Math.max(full, vv.height);
      panel.style.setProperty("--vv-top", `${vv.offsetTop}px`);
      panel.style.setProperty("--vv-h", `${vv.height}px`);
      // The keyboard is open: no room to leave for the home bar.
      const keyboardOpen = vv.height < full - 120;
      panel.classList.toggle("kb", keyboardOpen);
      // A frame later, once the box is in its new place.
      if (keyboardOpen && hidden) requestAnimationFrame(() => requestAnimationFrame(show));
      const log = logRef.current;
      if (log && toEnd) log.scrollTop = log.scrollHeight;
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    document.documentElement.classList.add("asst-open");
    return () => {
      show();
      panel.removeEventListener("mousedown", hide);
      panel.removeEventListener("focusin", hide);
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
      document.documentElement.classList.remove("asst-open");
      panel.classList.remove("kb");
    };
  }, [open, panelRef, logRef, toEnd]);
}
