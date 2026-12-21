// Links for the job card's call bar (src/components/cheat-card.tsx).

// WhatsApp wants the number in international form, digits only:
// "054-123 4567" → https://wa.me/972541234567. A number that already has a
// country code ("+44 20…", "972…") keeps it. Too short to be a phone: null.
export function whatsappLink(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  const international = phone.trim().startsWith("+") || digits.startsWith("972") ? digits : digits.replace(/^0/, "972");
  return international.length >= 10 ? `https://wa.me/${international}` : null;
}

// For tel: links: digits and a leading +, nothing else.
export const telLink = (phone: string) => `tel:${phone.trim().startsWith("+") ? "+" : ""}${phone.replace(/\D/g, "")}`;
