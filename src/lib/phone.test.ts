import { describe, expect, it } from "vitest";
import { telLink, whatsappLink } from "@/lib/phone";

describe("phone links", () => {
  it("turns an Israeli number into an international WhatsApp link", () => {
    expect(whatsappLink("054-123 4567")).toBe("https://wa.me/972541234567");
    expect(whatsappLink("03-6123456")).toBe("https://wa.me/97236123456");
  });

  it("keeps a country code that is already there", () => {
    expect(whatsappLink("+972 54-123-4567")).toBe("https://wa.me/972541234567");
    expect(whatsappLink("972541234567")).toBe("https://wa.me/972541234567");
    expect(whatsappLink("+44 20 7946 0958")).toBe("https://wa.me/442079460958");
  });

  it("gives no link for something that isn't a phone number", () => {
    expect(whatsappLink("")).toBeNull();
    expect(whatsappLink("שלוחה 12")).toBeNull();
  });

  it("dials digits only", () => {
    expect(telLink("054-123 4567")).toBe("tel:0541234567");
    expect(telLink("+972 54 123 4567")).toBe("tel:+972541234567");
  });
});
