"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { CHOICES_COOKIE, choicesText, pickChoices, type ChoiceKey, type Choices } from "@/lib/choices";

type Choose = <K extends ChoiceKey>(key: K, value: NonNullable<Choices[K]>) => void;

const Context = createContext<{ choices: Choices; choose: Choose }>({ choices: {}, choose: () => {} });

function writeCookie(choices: Choices) {
  document.cookie = `${CHOICES_COOKIE}=${encodeURIComponent(choicesText(choices))}; path=/; max-age=31536000; samesite=lax`;
}

// Holds the lists' settings (src/lib/choices.ts) for all the pages. `initial`
// is what the server read from the cookie.
export function ChoicesProvider({ initial, children }: { initial: Choices; children: ReactNode }) {
  const [choices, setChoices] = useState(initial);

  // The cookie may be gone while localStorage still remembers. Writing it on
  // every visit also renews it.
  useEffect(() => {
    try {
      const saved = { ...initial, ...pickChoices((key) => localStorage.getItem(key)) };
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the browser's storage once
      if (choicesText(saved) !== choicesText(initial)) setChoices(saved);
      if (Object.keys(saved).length) writeCookie(saved);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per visit
  }, []);

  const choose: Choose = (key, value) => {
    const next = { ...choices, [key]: value };
    setChoices(next);
    try {
      localStorage.setItem(key, value);
      writeCookie(next);
    } catch {}
  };

  return <Context value={{ choices, choose }}>{children}</Context>;
}

export const useChoices = () => useContext(Context);
