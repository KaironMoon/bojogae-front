self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Network-only passthrough to satisfy PWA installability without caching sensitive insurance data.
self.addEventListener("fetch", () => {});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }
  if (payload.expires_at && Date.parse(payload.expires_at) <= Date.now()) return;
  const isOtp = payload.event_type === "INSURER_OTP_REQUIRED";
  const isPortalOrChat =
    Boolean(payload.renotify) ||
    (typeof payload.tag === "string" && payload.tag.startsWith("bojogae-chat-")) ||
    (typeof payload.url === "string" && payload.url.startsWith("/c/"));
  const shouldRenotify = isOtp || isPortalOrChat;
  const icon =
    typeof payload.icon === "string" && payload.icon.startsWith("/")
      ? payload.icon
      : "/bojogae-icon.png";
  event.waitUntil(self.registration.showNotification(payload.title || "BOJOGAE", {
    body: payload.body || "새로운 알림이 도착했습니다.",
    icon,
    badge: "/favicon-32.png",
    tag: payload.tag || "bojogae-notification",
    renotify: shouldRenotify,
    silent: false,
    ...(shouldRenotify ? { vibrate: [200, 100, 200] } : {}),
    requireInteraction: isOtp,
    data: { url: payload.url || "/home" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  let requested;
  try { requested = new URL(event.notification.data?.url || "/home", self.location.origin); }
  catch { requested = new URL('/home', self.location.origin); }
  const target = requested.origin === self.location.origin ? requested.href : `${self.location.origin}/home`;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
    if (existing) {
      await existing.navigate(target);
      return existing.focus();
    }
    return self.clients.openWindow(target);
  })());
});
