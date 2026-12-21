// From student-web (same rules).
// A push subscription's endpoint is where the server sends each reminder. It
// comes from the browser, so only the real push services are accepted:
// otherwise anyone signed in could make the server POST to any address.
// Chrome/Edge on Android and desktop (Google), Safari and iPhone (Apple),
// Firefox (Mozilla), Edge on Windows (Microsoft).
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/];

export function isPushServiceEndpoint(endpoint: string) {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  return url.protocol === "https:" && url.port === "" && !url.username && PUSH_HOSTS.some((h) => h.test(url.hostname));
}

// More than this per user is not a person's devices.
export const MAX_PUSH_SUBSCRIPTIONS = 10;
