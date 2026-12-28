"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/components/ui";
import { detectIosDevice, detectStandalone } from "./InstallPrompt";

export interface PushRemindersSettingProps {
  /** Null when VAPID keys are not configured on the server (hides opt-in). */
  vapidPublicKey: string | null;
  /** Endpoints already saved on the server for the current user. */
  initialEndpoints: readonly string[];
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function getReadyRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  const reg =
    existing ??
    (await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    }));
  if (reg.active) return reg;

  const readyOrTimeout = Promise.race([
    navigator.serviceWorker.ready,
    new Promise<ServiceWorkerRegistration>((_, reject) =>
      window.setTimeout(
        () => reject(new Error("Service worker took too long to activate.")),
        6000,
      ),
    ),
  ]);
  return readyOrTimeout;
}

interface PushBrowserSupport {
  readonly supported: boolean | null;
  readonly iosNeedsInstall: boolean;
}

const SERVER_SUPPORT: PushBrowserSupport = {
  supported: null,
  iosNeedsInstall: false,
};

let cachedClientSupport: PushBrowserSupport = {
  supported: false,
  iosNeedsInstall: false,
};

function getClientSupportSnapshot(): PushBrowserSupport {
  const hasApis =
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;
  const iosNeedsInstall =
    !hasApis && detectIosDevice().isIos && !detectStandalone();

  if (
    cachedClientSupport.supported !== hasApis ||
    cachedClientSupport.iosNeedsInstall !== iosNeedsInstall
  ) {
    cachedClientSupport = { supported: hasApis, iosNeedsInstall };
  }
  return cachedClientSupport;
}

function getServerSupportSnapshot(): PushBrowserSupport {
  return SERVER_SUPPORT;
}

function subscribeNoop(): () => void {
  return () => {};
}

export function PushRemindersSetting({
  vapidPublicKey,
  initialEndpoints,
}: PushRemindersSettingProps) {
  const { supported, iosNeedsInstall } = useSyncExternalStore(
    subscribeNoop,
    getClientSupportSnapshot,
    getServerSupportSnapshot,
  );
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [knownEndpoints, setKnownEndpoints] = useState<string[]>(() => [
    ...initialEndpoints,
  ]);

  useEffect(() => {
    if (!vapidPublicKey || supported !== true) return;

    let cancelled = false;

    void (async () => {
      try {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        if (cancelled) return;
        const active =
          Notification.permission === "granted" &&
          sub !== null &&
          initialEndpoints.includes(sub.endpoint);
        setEnabled(active);
      } catch {
        if (!cancelled) setEnabled(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [vapidPublicKey, supported, initialEndpoints]);

  if (!vapidPublicKey) {
    return null;
  }

  async function enablePush() {
    if (!vapidPublicKey) return;
    setBusy(true);
    setError(null);

    try {
      if (Notification.permission === "denied") {
        setError("Notifications are blocked in your browser settings.");
        return;
      }

      if (Notification.permission === "default") {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          setError("Allow notifications in your browser to turn on reminders.");
          return;
        }
      }

      const reg = await getReadyRegistration();
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      const json = sub.toJSON();
      const endpoint = json.endpoint;
      const p256dh = json.keys?.p256dh;
      const auth = json.keys?.auth;
      if (!endpoint || !p256dh || !auth) {
        throw new Error("Incomplete push subscription from browser.");
      }

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint, keys: { p256dh, auth } }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(data?.error || "Could not save notification settings.");
      }

      setKnownEndpoints((prev) =>
        prev.includes(endpoint) ? prev : [...prev, endpoint],
      );
      setEnabled(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not turn on notifications.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function disablePush() {
    setBusy(true);
    setError(null);

    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      const endpoint = sub?.endpoint;

      const res = await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: endpoint ? JSON.stringify({ endpoint }) : undefined,
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(data?.error || "Could not turn off notifications.");
      }

      if (sub) {
        await sub.unsubscribe().catch(() => false);
      }

      setKnownEndpoints((prev) =>
        endpoint ? prev.filter((e) => e !== endpoint) : [],
      );
      setEnabled(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not turn off notifications.",
      );
    } finally {
      setBusy(false);
    }
  }

  const handleToggle = () => {
    if (busy || supported !== true) return;
    if (enabled) {
      void disablePush();
    } else {
      void enablePush();
    }
  };

  return (
    <li className="flex flex-col gap-2 rounded-[18px] bg-paper p-3.5">
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <b className="block text-[15px]">Reminders</b>
          <small className="text-xs font-semibold text-ink-soft">
            {supported === false
              ? iosNeedsInstall
                ? "Install shiftly to your home screen to enable notifications."
                : "Push notifications are not supported in this browser."
              : "New assignments and daily streak nudges"}
          </small>
        </span>

        {supported !== false && (
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Notifications"
            disabled={busy || supported === null}
            onClick={handleToggle}
            className={cn(
              "relative h-8 w-14 flex-none rounded-pill transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink disabled:cursor-not-allowed disabled:opacity-60",
              enabled ? "bg-ink" : "bg-muted",
            )}
          >
            <span
              className={cn(
                "absolute top-1 left-1 size-6 rounded-full transition-transform duration-300 ease-spring",
                enabled ? "translate-x-6 bg-lime" : "bg-paper",
              )}
            />
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="text-xs font-bold text-red">
          {error}
        </p>
      )}
      {!error && enabled && knownEndpoints.length > 0 && (
        <p className="text-xs font-semibold text-ink-soft">
          Push notifications are on for this device.
        </p>
      )}
    </li>
  );
}
