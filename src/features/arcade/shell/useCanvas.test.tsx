import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useCanvas, type CanvasView } from "./useCanvas";

let current: () => CanvasView | null;
function Probe() {
  const { ref, view } = useCanvas();
  return <canvas ref={(el) => { current = () => view.current; return ref(el); }} />;
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ setTransform() {} } as never);
  // The test page does not pass custom properties down to children.
  const real = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation((el) => real(el.closest("main") ?? el));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("follows the top bar when it grows without a change of the canvas size", async () => {
  const { container } = render(<main style={{ ["--arcade-top" as string]: "80px" }}><Probe /></main>);
  expect(current()?.top).toBe(80);
  container.querySelector("main")?.style.setProperty("--arcade-top", "112px");
  await waitFor(() => expect(current()?.top).toBe(112));
});
