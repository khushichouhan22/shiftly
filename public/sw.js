/* shiftly service worker (hand-written, no build step). */
const VERSION = "v2";
const STATIC_CACHE = `shiftly-static-${VERSION}`;
const KEEP = [STATIC_CACHE];

const OFFLINE_URL = "/offline";
const PRECACHE = [
  OFFLINE_URL,
  "/manifest.webmanifest",
  "/icons/icon-192",
  "/icons/icon-512",
  "/icons/maskable-512",
  "/icons/apple-180",
  "/icons/favicon-32",
];

async function precacheAppShell() {
  const cache = await caches.open(STATIC_CACHE);
  await cache.addAll(PRECACHE);

  try {
    const offlineRes = await cache.match(OFFLINE_URL);
    if (!offlineRes) return;
    const html = await offlineRes.text();
    const assetMatches = html.match(/\/_next\/static\/[^"'()\s<>\\]+/g) || [];
    const uniqueAssets = Array.from(new Set(assetMatches));
    if (uniqueAssets.length > 0) {
      await Promise.allSettled(uniqueAssets.map((asset) => cache.add(asset)));
    }
  } catch {
    // Offline page HTML is already cached; static assets will also cache during navigation.
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(precacheAppShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("shiftly-") && !KEEP.includes(k))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === "basic") {
    cache.put(request, res.clone());
  }
  return res;
}

// Network-only for authenticated/dynamic HTML pages; never store HTML in cache.
// Fall back to the public precached /offline shell when offline.
async function navigate(request) {
  try {
    return await fetch(request);
  } catch {
    const cache = await caches.open(STATIC_CACHE);
    return (
      (await cache.match(OFFLINE_URL)) ||
      new Response("Offline", { status: 503, statusText: "Offline" })
    );
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept or cache API calls or RSC payloads (may contain user-specific data).
  if (url.pathname.startsWith("/api/")) return;
  if (url.searchParams.has("_rsc") || request.headers.get("RSC") === "1") return;

  if (request.mode === "navigate") {
    event.respondWith(navigate(request));
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest" ||
    request.destination === "font"
  ) {
    event.respondWith(cacheFirst(request));
  }
});

function sanitizePath(rawUrl) {
  if (typeof rawUrl === "string" && rawUrl.startsWith("/") && !rawUrl.startsWith("//")) {
    return rawUrl;
  }
  return "/";
}

self.addEventListener("push", (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      try {
        data = { body: event.data.text() };
      } catch {
        data = {};
      }
    }
  }

  const title =
    typeof data.title === "string" && data.title.trim()
      ? data.title.trim()
      : "shiftly";
  const body =
    typeof data.body === "string" && data.body.trim()
      ? data.body.trim()
      : "Tap to open shiftly.";
  const url = sanitizePath(data.url);

  const options = {
    body,
    icon: "/icons/icon-192",
    badge: "/icons/favicon-32",
    data: { url },
    ...(typeof data.tag === "string" && data.tag ? { tag: data.tag } : {}),
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = sanitizePath(event.notification.data && event.notification.data.url);
  const targetUrl = new URL(path, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(async (windowClients) => {
        for (const client of windowClients) {
          try {
            if (new URL(client.url).origin === self.location.origin) {
              if ("focus" in client) await client.focus();
              if ("navigate" in client && client.url !== targetUrl) {
                return client.navigate(targetUrl);
              }
              return client;
            }
          } catch {
            // Fall back to opening a new window if focusing/navigating fails.
          }
        }
        return self.clients.openWindow(targetUrl);
      }),
  );
});
