import { describe, expect, it } from "vitest";
import { isPushServiceEndpoint } from "@/lib/push-endpoint";

describe("isPushServiceEndpoint", () => {
  it("accepts the real push services", () => {
    expect(isPushServiceEndpoint("https://fcm.googleapis.com/fcm/send/abc:def")).toBe(true);
    expect(isPushServiceEndpoint("https://web.push.apple.com/QGx3Yz")).toBe(true);
    expect(isPushServiceEndpoint("https://updates.push.services.mozilla.com/wpush/v2/gAAA")).toBe(true);
    expect(isPushServiceEndpoint("https://wns2-par02p.notify.windows.com/w/?token=x")).toBe(true);
  });

  it("rejects any other address", () => {
    expect(isPushServiceEndpoint("https://attacker.example/hang")).toBe(false);
    expect(isPushServiceEndpoint("https://fcm.googleapis.com.attacker.example/x")).toBe(false);
    expect(isPushServiceEndpoint("https://evilpush.apple.com.example/x")).toBe(false);
    expect(isPushServiceEndpoint("http://fcm.googleapis.com/fcm/send/x")).toBe(false);
    expect(isPushServiceEndpoint("https://fcm.googleapis.com:8443/x")).toBe(false);
    expect(isPushServiceEndpoint("https://user@fcm.googleapis.com/x")).toBe(false);
    expect(isPushServiceEndpoint("not a url")).toBe(false);
  });
});
