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
    const fit = () => {
      full = Math.max(full, vv.height);
      panel.style.setProperty("--vv-top", `${vv.offsetTop}px`);
      panel.style.setProperty("--vv-h", `${vv.height}px`);
      // The keyboard is open: no room to leave for the home bar.
      panel.classList.toggle("kb", vv.height < full - 120);
      const log = logRef.current;
      if (log && toEnd) log.scrollTop = log.scrollHeight;
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    document.documentElement.classList.add("asst-open");
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
      document.documentElement.classList.remove("asst-open");
      panel.classList.remove("kb");
    };
  }, [open, panelRef, logRef, toEnd]);
}
