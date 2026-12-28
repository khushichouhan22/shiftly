import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChoiceRating, Difficulty, Role } from "@/generated/prisma/client";
import type { Viewer } from "@/server/auth/session";

vi.mock("server-only", () => ({}));

const mockRevalidatePath = vi.fn();
const mockRequireRole = vi.fn<(...roles: Role[]) => Promise<Viewer>>();

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock("@/server/auth/session", () => ({
  requireRole: (...roles: Role[]) => mockRequireRole(...roles),
}));

const mockTx = {
  category: {
    findUnique: vi.fn(),
  },
  scenario: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    delete: vi.fn(),
  },
  assignment: {
    findMany: vi.fn(),
    updateMany: vi.fn(),
    deleteMany: vi.fn(),
  },
  scenarioStep: {
    update: vi.fn(),
    create: vi.fn(),
    deleteMany: vi.fn(),
  },
  choice: {
    update: vi.fn(),
    create: vi.fn(),
    deleteMany: vi.fn(),
  },
  attempt: {
    count: vi.fn(),
  },
  attemptAnswer: {
    count: vi.fn(),
  },
};

const mockDb = {
  category: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  scenario: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  $transaction: vi.fn(async (fn: (tx: typeof mockTx) => Promise<unknown>) =>
    fn(mockTx),
  ),
};

vi.mock("@/server/db", () => ({
  db: mockDb,
}));

import {
  createScenarioDraftAction,
  deleteScenarioAction,
  saveScenarioAction,
  setScenarioPublishedAction,
  updateCategoryAction,
} from "./actions";

const adminViewer: Viewer = {
  id: "user-admin",
  name: "Aditya Rao",
  role: Role.ADMIN,
  teamId: null,
  avatarKey: "buddy-1",
};

describe("admin content actions (real mode with mocked @/server/db)", () => {
  const prevDataSource = process.env.DATA_SOURCE;

  beforeEach(() => {
    process.env.DATA_SOURCE = "real";
    vi.clearAllMocks();
    mockRequireRole.mockResolvedValue(adminViewer);
  });

  afterEach(() => {
    process.env.DATA_SOURCE = prevDataSource;
  });

  it("updates category name & description and revalidates admin, manager, and employee routes", async () => {
    mockDb.category.findUnique.mockResolvedValue({
      id: "cat-1",
      slug: "handling-complaints",
    });
    mockDb.category.update.mockResolvedValue({});

    const res = await updateCategoryAction({
      id: "cat-1",
      name: "Complaint Care",
      description: "Handle customer complaints calmly and effectively.",
    });

    expect(res).toEqual({ ok: true, id: "cat-1" });
    expect(mockDb.category.update).toHaveBeenCalledWith({
      where: { id: "cat-1" },
      data: {
        name: "Complaint Care",
        description: "Handle customer complaints calmly and effectively.",
      },
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/categories");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/training");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/training/handling-complaints");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/manager");
  });

  it("creates a draft scenario with isPublished: false", async () => {
    mockDb.category.findUnique.mockResolvedValue({
      id: "cat-1",
      slug: "handling-complaints",
    });
    mockDb.scenario.create.mockResolvedValue({ id: "sc-new-1" });

    const res = await createScenarioDraftAction({
      title: "New Draft",
      categoryId: "cat-1",
      level: 2,
      difficulty: Difficulty.BEGINNER,
      xpReward: 40,
      situation: "Customer received wrong color.",
    });

    expect(res).toEqual({ ok: true, id: "sc-new-1" });
    expect(mockDb.scenario.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        categoryId: "cat-1",
        level: 2,
        title: "New Draft",
        isPublished: false,
      }),
      select: { id: true },
    });
  });

  it("saves existing steps and choices IN PLACE by id and appends new choices with higher ids", async () => {
    mockTx.scenario.findUnique.mockResolvedValue({
      id: "sc-1",
      categoryId: "cat-1",
      level: 1,
      isPublished: true,
      category: { id: "cat-1", slug: "handling-complaints" },
      steps: [
        {
          id: "step-1",
          order: 1,
          customerMessage: "Old msg",
          choices: [
            { id: "sc-1-s1-c1", text: "Old c1" },
            { id: "sc-1-s1-c2", text: "Old c2" },
          ],
        },
      ],
    });
    mockTx.category.findUnique.mockResolvedValue({
      id: "cat-1",
      slug: "handling-complaints",
    });
    mockTx.scenario.update.mockResolvedValue({});
    mockTx.scenarioStep.update.mockResolvedValue({});
    mockTx.choice.update.mockResolvedValue({});
    mockTx.choice.create.mockResolvedValue({});

    const res = await saveScenarioAction({
      id: "sc-1",
      title: "Updated Title",
      situation: "Updated situation.",
      categoryId: "cat-1",
      level: 1,
      difficulty: Difficulty.BEGINNER,
      xpReward: 50,
      steps: [
        {
          id: "step-1",
          clientKey: "step-1",
          customerMessage: "Edited msg",
          choices: [
            {
              id: "sc-1-s1-c1",
              text: "Edited c1",
              rating: ChoiceRating.BEST,
              points: 10,
              feedback: "Best.",
              nextStepKey: null,
            },
            {
              id: "sc-1-s1-c2",
              text: "Edited c2",
              rating: ChoiceRating.POOR,
              points: 0,
              feedback: "Poor.",
              nextStepKey: null,
            },
            {
              text: "New c3",
              rating: ChoiceRating.OKAY,
              points: 5,
              feedback: "Okay.",
              nextStepKey: null,
            },
          ],
        },
      ],
    });

    expect(res).toEqual({ ok: true, id: "sc-1" });
    expect(mockTx.scenarioStep.update).toHaveBeenCalledWith({
      where: { id: "step-1" },
      data: { order: 1, customerMessage: "Edited msg" },
    });
    expect(mockTx.choice.update).toHaveBeenCalledTimes(2);
    expect(mockTx.choice.deleteMany).not.toHaveBeenCalled();
    expect(mockTx.scenarioStep.deleteMany).not.toHaveBeenCalled();

    // New choice ID must sort strictly after sc-1-s1-c2
    const createCall = mockTx.choice.create.mock.calls[0]?.[0];
    expect(createCall.data.id > "sc-1-s1-c2").toBe(true);
  });

  it("blocks removing a choice or step that has AttemptAnswer rows", async () => {
    mockTx.scenario.findUnique.mockResolvedValue({
      id: "sc-1",
      categoryId: "cat-1",
      level: 1,
      isPublished: false,
      category: { id: "cat-1", slug: "handling-complaints" },
      steps: [
        {
          id: "step-1",
          order: 1,
          customerMessage: "Msg",
          choices: [
            { id: "c-1", text: "Choice 1" },
            { id: "c-2", text: "Choice 2" },
          ],
        },
      ],
    });
    mockTx.category.findUnique.mockResolvedValue({
      id: "cat-1",
      slug: "handling-complaints",
    });
    mockTx.attemptAnswer.count.mockResolvedValueOnce(3);

    const res = await saveScenarioAction({
      id: "sc-1",
      title: "Draft Title",
      situation: "Draft situation.",
      categoryId: "cat-1",
      level: 1,
      difficulty: Difficulty.BEGINNER,
      xpReward: 40,
      steps: [
        {
          id: "step-1",
          clientKey: "step-1",
          customerMessage: "Msg",
          choices: [
            {
              id: "c-1",
              text: "Choice 1",
              rating: ChoiceRating.BEST,
              points: 10,
              feedback: "Best.",
              nextStepKey: null,
            },
          ],
        },
      ],
    });

    expect(res).toEqual({
      ok: false,
      error: "Cannot remove a choice that already has employee answers.",
    });
    expect(mockTx.choice.deleteMany).not.toHaveBeenCalled();
  });

  it("swaps out the old published scenario and moves active assignments (deduping per team) in one transaction", async () => {
    mockTx.scenario.findUnique.mockResolvedValue({
      id: "sc-draft",
      categoryId: "cat-1",
      level: 2,
      isPublished: false,
      category: { slug: "handling-complaints" },
      steps: [
        {
          id: "s1",
          order: 1,
          customerMessage: "Hi",
          choices: [
            { id: "c1", text: "A", rating: "BEST", points: 10, feedback: "Good", nextStepId: null },
            { id: "c2", text: "B", rating: "POOR", points: 0, feedback: "Bad", nextStepId: null },
          ],
        },
      ],
    });
    mockTx.scenario.findMany.mockResolvedValue([{ id: "sc-old" }]);
    mockTx.scenario.updateMany.mockResolvedValue({ count: 1 });
    mockTx.scenario.update.mockResolvedValue({});
    mockTx.assignment.findMany.mockResolvedValue([
      {
        id: "assign-team-a-old",
        teamId: "team-a",
        scenarioId: "sc-old",
        dueDate: new Date("2099-01-10T18:29:59.000Z"),
      },
      {
        id: "assign-team-b-new",
        teamId: "team-b",
        scenarioId: "sc-draft",
        dueDate: new Date("2099-01-12T18:29:59.000Z"),
      },
      {
        id: "assign-team-b-old",
        teamId: "team-b",
        scenarioId: "sc-old",
        dueDate: new Date("2099-01-08T18:29:59.000Z"),
      },
    ]);
    mockTx.assignment.deleteMany.mockResolvedValue({ count: 1 });
    mockTx.assignment.updateMany.mockResolvedValue({ count: 1 });

    const res = await setScenarioPublishedAction({
      id: "sc-draft",
      isPublished: true,
    });

    expect(res).toEqual({ ok: true, id: "sc-draft" });
    expect(mockTx.scenario.updateMany).toHaveBeenCalledWith({
      where: {
        id: { not: "sc-draft" },
        categoryId: "cat-1",
        level: 2,
        isPublished: true,
      },
      data: { isPublished: false },
    });
    expect(mockTx.scenario.update).toHaveBeenCalledWith({
      where: { id: "sc-draft" },
      data: { isPublished: true },
    });
    expect(mockTx.assignment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          scenarioId: { in: ["sc-old", "sc-draft"] },
          dueDate: { gte: expect.any(Date) },
        },
      }),
    );
    expect(mockTx.assignment.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["assign-team-b-old"] } },
    });
    expect(mockTx.assignment.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["assign-team-a-old"] } },
      data: { scenarioId: "sc-draft" },
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/assignments");
  });

  it("blocks deleting a scenario with attempts and hides raw DB errors", async () => {
    mockTx.scenario.findUnique.mockResolvedValueOnce({
      id: "sc-draft",
      categoryId: "cat-1",
      level: 1,
      isPublished: false,
      category: { slug: "handling-complaints" },
    });
    mockTx.attempt.count.mockResolvedValueOnce(2);

    const blocked = await deleteScenarioAction({ id: "sc-draft" });
    expect(blocked).toEqual({
      ok: false,
      error: "Cannot delete a scenario that has employee attempts.",
    });
    expect(mockTx.scenario.delete).not.toHaveBeenCalled();

    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockTx.scenario.findUnique.mockRejectedValueOnce(
      new Error("FATAL: postgres connection string leaked"),
    );
    const failed = await deleteScenarioAction({ id: "sc-draft" });
    expect(failed).toEqual({ ok: false, error: "Failed to delete scenario." });
    expect(errSpy).toHaveBeenCalled();
    errSpy.mockRestore();
  });
});
