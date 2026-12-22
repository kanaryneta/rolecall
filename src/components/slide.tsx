"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, type HTMLAttributes } from "react";

// A row of buttons, one of them chosen: the chosen background is one shape
// that slides to the next chosen button (from semel-web). The buttons are the
// row's direct children. Until the shape is placed (data-ready) the chosen
// button paints its own background, so the server's page already looks right.
const CHOSEN = [
  ':scope > [aria-pressed="true"]',
  ':scope > [aria-current="page"]',
  ':scope > [aria-selected="true"]',
].join(",");

function chosenIn(row: HTMLElement) {
  return (
    row.querySelector<HTMLElement>(CHOSEN) ??
    // Chosen by the screen's width and not by a tap (.view.auto in globals.css).
    [...row.children].find((el): el is HTMLElement => getComputedStyle(el).getPropertyValue("--on").trim() === "1")
  );
}

export function Slide({ as: Tag = "div", className = "", children, ...rest }: { as?: "div" | "nav" | "span" } & HTMLAttributes<HTMLElement>) {
  const row = useRef<HTMLElement | null>(null);
  const pill = useRef<HTMLElement>(null);
  const last = useRef<{ button: HTMLElement; place: string } | null>(null);

  const place = useCallback(() => {
    const el = row.current;
    const p = pill.current;
    if (!el || !p) return;
    const button = chosenIn(el);
    el.dataset.ready = "";
    // Nothing chosen, or the row is hidden now.
    if (!button?.offsetWidth) {
      p.style.opacity = "0";
      last.current = null;
      return;
    }
    const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = button;
    const now = [x, y, w, h].join();
    // Already there, or on its way: another render must not cut the slide short.
    if (last.current?.button === button && last.current.place === now) return;
    // Only a move from button to button slides. The first place and a change of size are immediate.
    // So is anything before she touched the page (a saved choice being restored).
    const moved = !!last.current && last.current.button !== button && navigator.userActivation?.hasBeenActive !== false;
    p.style.transition = moved ? "" : "none";
    p.style.opacity = "1";
    p.style.translate = `${x}px ${y}px`;
    p.style.width = `${w}px`;
    p.style.height = `${h}px`;
    last.current = { button, place: now };
    // It swells a little on the way, and settles.
    if (moved && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      p.animate({ scale: ["1", "1.05 1.12", "1"] }, { duration: 380, easing: "ease-in-out" });
    }
  }, []);

  useLayoutEffect(place);
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const observer = new ResizeObserver(place);
    observer.observe(el);
    window.addEventListener("resize", place);
    // The font arrives after the first drawing, and changes the buttons' widths.
    void document.fonts?.ready.then(place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [place]);

  return (
    <Tag ref={(el: HTMLElement | null) => { row.current = el; }} className={`${className} slide`} {...rest}>
      <i ref={pill} className="slide-pill" aria-hidden="true" />
      {children}
    </Tag>
  );
}
