self.addEventListener("push", (event) => {
  if (!event.data) return;
  const payload = event.data.json();
  event.waitUntil(
    self.registration.showNotification(payload.title || "ResultPulse Update", {
      body: payload.body || "You have a new update in ResultPulse.",
      data: { url: payload.url || "/dashboard" },
      tag: "resultpulse-notification",
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/dashboard";
  event.waitUntil(clients.openWindow(targetUrl));
});
