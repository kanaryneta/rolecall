// From student-web.
// Service worker: runs in the background, even when no RoleCall tab is open.
// Its only job here is push notifications: show them (and the number on the
// app's icon), and open the app when one is tapped. No offline caching.

// A new version of this file takes over right away, instead of waiting until
// every RoleCall tab is closed. Safe here: there is no cache to migrate.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  if (!event.data) return;
  const { title, body, url, tag, badge } = event.data.json();

  // The number on the app's icon (src/components/app-badge.tsx), set from
  // the morning reminder before the app is even opened.
  if (typeof badge === "number" && self.navigator.setAppBadge) {
    self.navigator.setAppBadge(badge).catch(() => {});
  }

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      dir: "rtl",
      lang: "he",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      // The server picks the tag: one per day for the morning reminder ("מה יש היום") (a
      // second send the same day replaces the first), a unique one for tests.
      // A notification that replaces one with the same tag may arrive
      // silently, so a new day never reuses yesterday's tag.
      tag: tag ?? "rolecall",
      renotify: true,
      data: { url: url ?? "/" },
    }),
  );
});

// Tapping the notification: focus an open RoleCall window if there is one,
// otherwise open a new one.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // Only a page of this site: a notification never opens another site.
  const target = new URL(event.notification.data?.url ?? "/", self.location.origin);
  const url = target.origin === self.location.origin ? target.href : self.location.origin + "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => w.url.startsWith(self.location.origin));
      if (open) return open.focus().then((w) => w.navigate(url));
      return self.clients.openWindow(url);
    }),
  );
});
