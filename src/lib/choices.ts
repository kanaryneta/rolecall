// How each list looks: kept on the device (localStorage, one key
// each), and copied to one cookie so the server draws the page that way from
// the first frame. Without the cookie the page showed the default and then
// jumped to the saved choice. localStorage stays the source: Safari deletes a cookie
// written by the page after a week without a visit.

export const CHOICES = {
  "jobs-view": ["grid", "list"],
  "jobs-order": ["urgent", "recent"],
  "week-days": ["3", "7"],
  "contacts-order": ["name", "recent"],
  "topics-view": ["grid", "list"],
} as const;

export type ChoiceKey = keyof typeof CHOICES;
export type Choices = { [K in ChoiceKey]?: (typeof CHOICES)[K][number] };

export const CHOICES_COOKIE = "rolecall-choices";

// Keeps only known keys with known values: a cookie can hold anything.
export function pickChoices(read: (key: ChoiceKey) => string | null): Choices {
  const found = (Object.keys(CHOICES) as ChoiceKey[]).flatMap((key) => {
    const value = read(key);
    return value !== null && (CHOICES[key] as readonly string[]).includes(value) ? [[key, value]] : [];
  });
  return Object.fromEntries(found) as Choices;
}

export function parseChoices(cookie: string | undefined): Choices {
  const saved = new URLSearchParams(cookie ?? "");
  return pickChoices((key) => saved.get(key));
}

export const choicesText = (choices: Choices) => new URLSearchParams(choices).toString();
