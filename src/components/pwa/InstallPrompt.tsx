"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Button, cn } from "@/components/ui";

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
let listenersAttached = false;
const promptSubscribers = new Set<() => void>();

function notifyPromptSubscribers() {
  for (const listener of promptSubscribers) {
    listener();
  }
}

function subscribePrompt(listener: () => void): () => void {
  promptSubscribers.add(listener);
  return () => {
    promptSubscribers.delete(listener);
  };
}

function getDeferredSnapshot(): BeforeInstallPromptEvent | null {
  return deferredInstallPrompt;
}

function getDeferredServerSnapshot(): BeforeInstallPromptEvent | null {
  return null;
}

/**
 * Registers global `beforeinstallprompt` / `appinstalled` listeners once per window
 * so prompts fired on earlier routes (like `/`) are still available on `/profile`.
 */
export function ensureInstallPromptListeners(): void {
  if (typeof window === "undefined" || listenersAttached) return;
  listenersAttached = true;

  window.addEventListener("beforeinstallprompt", (e: Event) => {
    e.preventDefault();
    deferredInstallPrompt = e as BeforeInstallPromptEvent;
    notifyPromptSubscribers();
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    notifyPromptSubscribers();
  });
}

export function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

export function detectIosDevice(): { isIos: boolean; isSafari: boolean } {
  if (typeof navigator === "undefined") return { isIos: false, isSafari: false };
  const ua = navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return { isIos, isSafari };
}

export type InstallPromptState = {
  /** A native install prompt is available (Android/desktop Chrome/Edge). */
  canInstall: boolean;
  /** Shows the native prompt. Resolves true if the user accepted. */
  promptInstall: () => Promise<boolean>;
  /** Already running as an installed app. */
  isStandalone: boolean;
  /** iOS device, not installed: show Share -> Add to Home Screen instructions. */
  showIosHint: boolean;
  /** True on iOS Safari; false on third-party iOS browsers (CriOS/FxiOS). */
  isIosSafari: boolean;
};

export function useInstallPrompt(): InstallPromptState {
  const deferred = useSyncExternalStore(
    subscribePrompt,
    getDeferredSnapshot,
    getDeferredServerSnapshot,
  );
  const [isStandalone, setIsStandalone] = useState(false);
  const [ios, setIos] = useState({ isIos: false, isSafari: false });

  useEffect(() => {
    ensureInstallPromptListeners();
    // Browser-only detection, done after hydration to avoid mismatches.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsStandalone(detectStandalone());
    setIos(detectIosDevice());

    const mq = window.matchMedia("(display-mode: standalone)");
    const onDisplayChange = () => setIsStandalone(detectStandalone());
    const onInstalled = () => setIsStandalone(true);
    mq.addEventListener?.("change", onDisplayChange);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      mq.removeEventListener?.("change", onDisplayChange);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    const promptEvent = deferredInstallPrompt;
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    deferredInstallPrompt = null;
    notifyPromptSubscribers();
    if (outcome === "accepted") {
      setIsStandalone(true);
    }
    return outcome === "accepted";
  }, []);

  return {
    canInstall: deferred !== null && !isStandalone,
    promptInstall,
    isStandalone,
    showIosHint: ios.isIos && !isStandalone,
    isIosSafari: ios.isIos && ios.isSafari,
  };
}

/** Install control for the Profile settings row. */
export function InstallButton({ className }: { className?: string }) {
  const { canInstall, promptInstall, isStandalone, showIosHint, isIosSafari } =
    useInstallPrompt();

  if (isStandalone) {
    return (
      <span
        className={cn(
          "rounded-pill bg-lime px-3 py-1 text-xs font-extrabold text-ink",
          className,
        )}
      >
        Installed
      </span>
    );
  }

  if (canInstall) {
    return (
      <Button
        variant="lime"
        size="sm"
        className={className}
        onClick={() => void promptInstall()}
      >
        Install app
      </Button>
    );
  }

  if (showIosHint) {
    return (
      <p
        className={cn(
          "max-w-[220px] text-right text-[12px] leading-snug font-semibold text-ink-soft",
          className,
        )}
      >
        {isIosSafari
          ? "Tap Share, then Add to Home Screen."
          : "Open in Safari, tap Share, then Add to Home Screen."}
      </p>
    );
  }

  return (
    <span
      className={cn(
        "text-right text-[12px] font-semibold text-ink-soft",
        className,
      )}
    >
      Use browser menu to install
    </span>
  );
}
