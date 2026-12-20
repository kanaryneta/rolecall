// The first word of a full name: "נטע כנרי" → "נטע". The assistant calls the
// user by it. Empty when there is no name.
export function firstName(fullName: string | null | undefined) {
  return (fullName ?? "").trim().split(/\s+/)[0] ?? "";
}
