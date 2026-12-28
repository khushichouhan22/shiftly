"use client";

import { useEffect } from "react";
import { ensureInstallPromptListeners } from "./InstallPrompt";

const ENABLED =
  process.env.NODE_ENV === "production" ||
  process.env.NEXT_PUBLIC_SW_DEV === "1";

/** Registers /sw.js and captures early PWA install prompts. Renders nothing. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    ensureInstallPromptListeners();
    if (!ENABLED || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((err) => console.error("Service worker registration failed", err));
  }, []);
  return null;
}
