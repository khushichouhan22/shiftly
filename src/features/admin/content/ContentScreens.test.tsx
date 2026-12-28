import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CategoriesScreen } from "./CategoriesScreen";
import { ScenarioEditorScreen } from "./ScenarioEditorScreen";
import { ScenariosDirectoryScreen } from "./ScenariosDirectoryScreen";
import type {
  AdminCategoryItem,
  AdminScenarioEditorData,
  AdminScenariosDirectoryData,
} from "./types";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [k: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const CATEGORIES: AdminCategoryItem[] = [
  {
    id: "cat-handling-complaints",
    slug: "handling-complaints",
    name: "Handling Complaints",
    description: "Listen, apologize, and own the problem.",
    colorToken: "peach",
    objectKey: "megaphone",
    order: 1,
    bossName: "Mr. Sharma",
    scenarioCount: 5,
    publishedCount: 4,
  },
  {
    id: "cat-customer-queries",
    slug: "customer-queries",
    name: "Customer Queries",
    description: "Give clear and helpful answers.",
    colorToken: "sky",
    objectKey: "bubble",
    order: 2,
    bossName: "Ms. Rao",
    scenarioCount: 4,
    publishedCount: 4,
  },
];

describe("admin content screens", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders ScenariosDirectoryScreen with filters and creates a draft", async () => {
    const data: AdminScenariosDirectoryData = {
      categories: CATEGORIES,
      scenarios: [
        {
          id: "sc-hc-1",
          categoryId: "cat-handling-complaints",
          categorySlug: "handling-complaints",
          categoryName: "Handling Complaints",
          categoryColorToken: "peach",
          level: 1,
          title: "The [delayed] parcel",
          situation: "Birthday parcel is late.",
          difficulty: "BEGINNER",
          xpReward: 40,
          isPublished: true,
          stepCount: 1,
          attemptCount: 2,
          createdAt: "2026-11-01T09:00:00.000Z",
        },
        {
          id: "sc-cq-draft",
          categoryId: "cat-customer-queries",
          categorySlug: "customer-queries",
          categoryName: "Customer Queries",
          categoryColorToken: "sky",
          level: 2,
          title: "Warranty draft",
          situation: "Extended cover question.",
          difficulty: "INTERMEDIATE",
          xpReward: 60,
          isPublished: false,
          stepCount: 2,
          attemptCount: 0,
          createdAt: "2026-11-02T09:00:00.000Z",
        },
      ],
    };

    const onCreateDraft = vi.fn().mockResolvedValue({ ok: true, id: "sc-new" });
    const onScenarioCreated = vi.fn();

    render(
      <ScenariosDirectoryScreen
        data={data}
        onCreateDraft={onCreateDraft}
        onSetPublished={vi.fn()}
        onDelete={vi.fn()}
        onScenarioCreated={onScenarioCreated}
      />,
    );

    expect(screen.getByText("The [delayed] parcel")).toBeDefined();
    expect(screen.getByText("Warranty draft")).toBeDefined();

    // Filter by status = Drafts only
    fireEvent.change(screen.getByLabelText("Filter by publish status"), {
      target: { value: "draft" },
    });
    expect(screen.queryByText("The [delayed] parcel")).toBeNull();
    expect(screen.getByText("Warranty draft")).toBeDefined();

    // Reset filter and open New draft modal
    fireEvent.change(screen.getByLabelText("Filter by publish status"), {
      target: { value: "all" },
    });
    fireEvent.click(screen.getByRole("button", { name: "New draft" }));

    fireEvent.change(screen.getByLabelText(/^Title/), {
      target: { value: "Damaged box" },
    });
    fireEvent.change(screen.getByLabelText(/^Situation/), {
      target: { value: "Box arrived dented at customer doorstep." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create draft" }));

    await waitFor(() => {
      expect(onCreateDraft).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Damaged box",
          situation: "Box arrived dented at customer doorstep.",
        }),
      );
      expect(onScenarioCreated).toHaveBeenCalledWith("sc-new");
    });
  });

  it("renders ScenarioEditorScreen, saves edits, and blocks removing answered step", async () => {
    const editorData: AdminScenarioEditorData = {
      categories: CATEGORIES,
      publishedBySlot: {
        "cat-handling-complaints:1": { id: "sc-hc-1", title: "Live L1" },
      },
      scenario: {
        id: "sc-draft-1",
        categoryId: "cat-handling-complaints",
        level: 1,
        title: "Draft scenario",
        situation: "Customer wants help.",
        difficulty: "BEGINNER",
        xpReward: 40,
        isPublished: false,
        attemptCount: 1,
        createdAt: "2026-11-01T09:00:00.000Z",
        steps: [
          {
            id: "step-1",
            scenarioId: "sc-draft-1",
            order: 1,
            customerMessage: "Where is my order?",
            answerCount: 1,
            choices: [
              {
                id: "c1",
                stepId: "step-1",
                text: "Let me check right now.",
                rating: "BEST",
                points: 10,
                feedback: "Best.",
                nextStepId: null,
                answerCount: 1,
              },
              {
                id: "c2",
                stepId: "step-1",
                text: "Wait.",
                rating: "POOR",
                points: 0,
                feedback: "Poor.",
                nextStepId: null,
                answerCount: 0,
              },
            ],
          },
        ],
      },
    };

    const onSave = vi.fn().mockResolvedValue({ ok: true, id: "sc-draft-1" });

    render(
      <ScenarioEditorScreen
        data={editorData}
        onSave={onSave}
        onSetPublished={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    // Trying to remove a step with answers shows block notice
    fireEvent.click(screen.getByRole("button", { name: "Remove step" }));
    expect(
      screen.getByText(
        "Cannot remove a step that already has employee answers.",
      ),
    ).toBeDefined();

    // Save changes submits payload with in-place step and choice IDs
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "sc-draft-1",
          steps: [
            expect.objectContaining({
              id: "step-1",
              choices: expect.arrayContaining([
                expect.objectContaining({ id: "c1" }),
                expect.objectContaining({ id: "c2" }),
              ]),
            }),
          ],
        }),
      );
    });
  });

  it("renders CategoriesScreen with edit only (no create/delete) and submits updates", async () => {
    const onUpdateCategory = vi.fn().mockResolvedValue({ ok: true, id: CATEGORIES[0]!.id });

    render(
      <CategoriesScreen
        categories={CATEGORIES}
        onUpdateCategory={onUpdateCategory}
      />,
    );

    expect(screen.queryByRole("button", { name: /create|new|delete/i })).toBeNull();

    const editButtons = screen.getAllByRole("button", { name: "Edit" });
    fireEvent.click(editButtons[0]!);

    fireEvent.change(screen.getByLabelText(/^Category name/), {
      target: { value: "Complaint Excellence" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(onUpdateCategory).toHaveBeenCalledWith({
        id: "cat-handling-complaints",
        name: "Complaint Excellence",
        description: "Listen, apologize, and own the problem.",
      });
    });
  });
});
