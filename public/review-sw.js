// Shows alerts for the private review page. Registered only for /review, and stores nothing.
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("push", (event) => {
  let alert = {};
  try { alert = event.data.json(); } catch { /* still show something: phones cancel alerts that stay silent */ }
  const jobs = [
    self.registration.showNotification(alert.title || "New message", {
      body: alert.body || "Tap to read it on the review page.",
      icon: "/review-icon.png",
      tag: "messages",
      renotify: true,
    }),
  ];
  if (alert.waiting && self.navigator.setAppBadge) jobs.push(self.navigator.setAppBadge(alert.waiting).catch(() => {}));
  event.waitUntil(Promise.all(jobs));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const open = pages.find((p) => new URL(p.url).pathname === "/review");
    if (!open) return self.clients.openWindow("/review#messages");
    open.postMessage("messages");
    return open.focus();
  })());
});
