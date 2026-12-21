import webpush from "web-push";
import { prisma } from "@/lib/prisma";

// Web Push (from student-web): the server signs each message with its VAPID
// private key, so the browser's push service (Google, Apple, Mozilla) knows
// it comes from this site. The public key is also given to the browser when
// it subscribes. Without the keys (not set up yet), push is simply off.
// NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY: `npx web-push generate-vapid-keys`.
// VAPID_SUBJECT: "mailto:" and an address the push services can write to.
export function pushReady() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:rolecall@example.com", publicKey, privateKey);
  return true;
}

// `tag`: notifications with the same tag replace each other on the device.
// `badge`: the number on the app's icon (how many urgent things), if given.
export type PushMessage = { title: string; body: string; url?: string; tag?: string; badge?: number };

// Sends one message to every device the user subscribed. Subscriptions the
// push service says are gone (404/410: notifications turned off, app
// removed) are deleted, so we stop trying them.
export async function sendPushToUser(userId: string, message: PushMessage) {
  if (!pushReady()) return { sent: 0, removed: 0 };

  const subscriptions = await prisma.pushSubscription.findMany({ where: { userId } });
  const results = await Promise.all(
    subscriptions.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(message),
          // A phone that is off gets it within 12 hours, or not at all. The
          // timeout: a push service that doesn't answer can't hold up the
          // morning run for everyone after this user.
          { TTL: 12 * 60 * 60, timeout: 10_000 },
        );
        return "sent" as const;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) return s.id;
        console.error("Push failed", status, error);
        return "failed" as const;
      }
    }),
  );

  const gone = results.filter((r) => r !== "sent" && r !== "failed");
  if (gone.length > 0) {
    await prisma.pushSubscription.deleteMany({ where: { id: { in: gone } } });
  }
  return { sent: results.filter((r) => r === "sent").length, removed: gone.length };
}
