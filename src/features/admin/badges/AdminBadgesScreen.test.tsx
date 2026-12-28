import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminBadgesScreen } from "./AdminBadgesScreen";
import type { AdminBadgeRow } from "./types";

const SAMPLE_BADGES: AdminBadgeRow[] = [
  {
    id: "badge-1",
    key: "first-steps",
    name: "First Steps",
    description: "Finish your first scenario.",
    objectKey: "medal",
    ruleType: "scenarios_completed",
    ruleValue: 1,
    earnedCount: 14,
    createdAt: "2026-11-01T09:00:00.000Z",
  },
  {
    id: "badge-2",
    key: "zero-earned",
    name: "Unclaimed Gem",
    description: "Earn 12 stars in one category.",
    objectKey: "gem",
    ruleType: "category_stars",
    ruleValue: 12,
    earnedCount: 0,
    createdAt: "2026-11-02T09:00:00.000Z",
  },
];

describe("AdminBadgesScreen", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders badges with earned user counts", () => {
    render(
      <AdminBadgesScreen
        initialBadges={SAMPLE_BADGES}
        onCreateBadge={vi.fn()}
        onUpdateBadge={vi.fn()}
        onDeleteBadge={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "[Badges]",
    );
    expect(screen.getByText("First Steps")).toBeDefined();
    expect(screen.getByText("14 users")).toBeDefined();
    expect(screen.getByText("0 users")).toBeDefined();
  });

  it("creates a badge with ruleType select, objectKey preview, and positive whole ruleValue", async () => {
    const onCreateBadge = vi.fn().mockResolvedValue({
      ok: true,
      data: {
        id: "badge-3",
        key: "fast-learner",
        name: "Fast Learner",
        description: "Finish 5 scenarios.",
        objectKey: "rocket",
        ruleType: "scenarios_completed",
        ruleValue: 5,
        earnedCount: 0,
        createdAt: "2026-12-28T10:00:00.000Z",
      },
    });

    render(
      <AdminBadgesScreen
        initialBadges={SAMPLE_BADGES}
        onCreateBadge={onCreateBadge}
        onUpdateBadge={vi.fn()}
        onDeleteBadge={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "New badge" }));

    fireEvent.change(screen.getByLabelText("Badge name"), {
      target: { value: "Fast Learner" },
    });
    expect((screen.getByLabelText("Badge key") as HTMLInputElement).value).toBe(
      "fast-learner",
    );

    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Finish 5 scenarios." },
    });
    fireEvent.change(screen.getByLabelText("Badge image"), {
      target: { value: "rocket" },
    });
    fireEvent.change(screen.getByLabelText("Rule type"), {
      target: { value: "scenarios_completed" },
    });
    fireEvent.change(screen.getByLabelText("Rule value"), {
      target: { value: "5" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Create badge" }));

    await waitFor(() => {
      expect(onCreateBadge).toHaveBeenCalledWith({
        key: "fast-learner",
        name: "Fast Learner",
        description: "Finish 5 scenarios.",
        objectKey: "rocket",
        ruleType: "scenarios_completed",
        ruleValue: 5,
      });
    });

    expect(await screen.findByText("Fast Learner")).toBeDefined();
  });

  it("keeps badge key immutable in edit mode and submits updated fields", async () => {
    const onUpdateBadge = vi.fn().mockResolvedValue({
      ok: true,
      data: {
        ...SAMPLE_BADGES[0]!,
        name: "First Steps Plus",
        ruleValue: 2,
      },
    });

    render(
      <AdminBadgesScreen
        initialBadges={SAMPLE_BADGES}
        onCreateBadge={vi.fn()}
        onUpdateBadge={onUpdateBadge}
        onDeleteBadge={vi.fn()}
      />,
    );

    const editButtons = screen.getAllByRole("button", { name: "Edit" });
    fireEvent.click(editButtons[0]!);

    const keyInput = screen.getByLabelText("Badge key") as HTMLInputElement;
    expect(keyInput.disabled).toBe(true);
    expect(keyInput.value).toBe("first-steps");

    fireEvent.change(screen.getByLabelText("Badge name"), {
      target: { value: "First Steps Plus" },
    });
    fireEvent.change(screen.getByLabelText("Rule value"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(onUpdateBadge).toHaveBeenCalledWith({
        id: "badge-1",
        name: "First Steps Plus",
        description: "Finish your first scenario.",
        objectKey: "medal",
        ruleType: "scenarios_completed",
        ruleValue: 2,
      });
    });
  });

  it("shows earned user count in delete confirmation dialog and deletes on confirm", async () => {
    const onDeleteBadge = vi.fn().mockResolvedValue({ ok: true, id: "badge-1" });

    render(
      <AdminBadgesScreen
        initialBadges={SAMPLE_BADGES}
        onCreateBadge={vi.fn()}
        onUpdateBadge={vi.fn()}
        onDeleteBadge={onDeleteBadge}
      />,
    );

    const deleteButtons = screen.getAllByRole("button", { name: "Delete" });
    fireEvent.click(deleteButtons[0]!);

    expect(
      screen.getByText(/remove it from all 14 users who earned it/i),
    ).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Delete badge" }));

    await waitFor(() => {
      expect(onDeleteBadge).toHaveBeenCalledWith({ id: "badge-1" });
    });

    await waitFor(() => {
      expect(screen.queryByText("First Steps")).toBeNull();
    });
  });
});
