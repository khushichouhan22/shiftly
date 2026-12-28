import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ensureInstallPromptListeners, InstallButton } from "./InstallPrompt";
import { PushRemindersSetting } from "./PushRemindersSetting";

function mockMatchMedia(standalone: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === "(display-mode: standalone)" ? standalone : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

describe("PWA InstallButton & PushRemindersSetting", () => {
  const originalUserAgent = navigator.userAgent;
  const originalPlatform = navigator.platform;

  beforeEach(() => {
    mockMatchMedia(false);
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value: originalUserAgent,
    });
    Object.defineProperty(navigator, "platform", {
      configurable: true,
      value: originalPlatform,
    });
  });

  it("captures beforeinstallprompt globally and triggers prompt on Install app click", async () => {
    ensureInstallPromptListeners();
    const promptFn = vi.fn().mockResolvedValue(undefined);
    const promptEvent = new Event("beforeinstallprompt") as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
    };
    promptEvent.prompt = promptFn;
    promptEvent.userChoice = Promise.resolve({ outcome: "accepted" });

    // Fire before mounting InstallButton (simulates firing on / before visiting /profile)
    act(() => {
      window.dispatchEvent(promptEvent);
    });

    render(<InstallButton />);
    const btn = await screen.findByRole("button", { name: /install app/i });
    fireEvent.click(btn);

    expect(promptFn).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.getByText(/installed/i)).toBeTruthy();
    });
  });

  it("shows iOS Add to Home Screen instructions on iOS Safari", async () => {
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    });
    Object.defineProperty(navigator, "platform", {
      configurable: true,
      value: "iPhone",
    });

    render(<InstallButton />);
    expect(
      await screen.findByText(/tap share, then add to home screen/i),
    ).toBeTruthy();
  });

  it("hides push opt-in when vapidPublicKey is null", () => {
    const { container } = render(
      <PushRemindersSetting vapidPublicKey={null} initialEndpoints={[]} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("never prompts on mount and subscribes/unsubscribes when toggled", async () => {
    const requestPermission = vi.fn().mockResolvedValue("granted");
    Object.defineProperty(window, "Notification", {
      configurable: true,
      value: {
        permission: "default",
        requestPermission,
      },
    });
    Object.defineProperty(window, "PushManager", {
      configurable: true,
      value: function PushManager() {},
    });

    const mockUnsubscribe = vi.fn().mockResolvedValue(true);
    const mockSub = {
      endpoint: "https://push.example/sub-abc",
      toJSON: () => ({
        endpoint: "https://push.example/sub-abc",
        keys: { p256dh: "p256-test", auth: "auth-test" },
      }),
      unsubscribe: mockUnsubscribe,
    };

    let savedSub: typeof mockSub | null = null;
    const mockReg = {
      active: {} as ServiceWorker,
      pushManager: {
        getSubscription: vi.fn(async () => savedSub),
        subscribe: vi.fn(async () => {
          savedSub = mockSub;
          return mockSub;
        }),
      },
    };

    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: {
        getRegistration: vi.fn().mockResolvedValue(mockReg),
        register: vi.fn().mockResolvedValue(mockReg),
        ready: Promise.resolve(mockReg),
      },
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <PushRemindersSetting
        vapidPublicKey="BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8"
        initialEndpoints={[]}
      />,
    );

    const toggle = screen.getByRole("switch", { name: /notifications/i });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(requestPermission).not.toHaveBeenCalled();

    // Opt in
    fireEvent.click(toggle);
    await waitFor(() => {
      expect(toggle.getAttribute("aria-checked")).toBe("true");
    });
    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/push/subscribe",
      expect.objectContaining({ method: "POST" }),
    );

    // Opt out
    fireEvent.click(toggle);
    await waitFor(() => {
      expect(toggle.getAttribute("aria-checked")).toBe("false");
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/push/subscribe",
      expect.objectContaining({ method: "DELETE" }),
    );
    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  });
});
