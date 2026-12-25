import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IntroStory } from "./IntroStory";

afterEach(cleanup);

describe("IntroStory", () => {
  it("advances and goes back with arrow keys and buttons", async () => {
    const onFinish = vi.fn();
    render(<IntroStory onFinish={onFinish} />);

    expect(screen.getByRole("region", { name: "Scene 1 of 3" })).toBeTruthy();

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(await screen.findByRole("region", { name: "Scene 2 of 3" })).toBeTruthy();

    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(await screen.findByRole("region", { name: "Scene 1 of 3" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByRole("region", { name: "Scene 2 of 3" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByRole("region", { name: "Scene 3 of 3" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("finishes immediately when Skip is clicked", () => {
    const onFinish = vi.fn();
    render(<IntroStory onFinish={onFinish} />);

    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });
});
