import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Role } from "@/generated/prisma/client";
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

import { mockHomeRepo, mockTrainingRepo, resetMockState } from "@/data/mock";
import { addDays } from "@/lib/gamification";
import { todayISO } from "@/lib/time";
import { resetMockContentStore, updateMockScenario } from "@/server/admin/mock/content";
import {
  addMockAssignment,
  listMockAssignmentsForTeam,
  resetMockAssignments,
} from "@/server/manager/mock";
import {
  createScenarioDraftAction,
  deleteScenarioAction,
  loadAdminCategories,
  loadAdminScenarioEditor,
  loadAdminScenariosDirectory,
  saveScenarioAction,
  setScenarioPublishedAction,
  updateCategoryAction,
} from "./index";
import { generateOrderedChoiceIds } from "./validation";

const adminViewer: Viewer = {
  id: "user-admin",
  name: "Aditya Rao",
  role: Role.ADMIN,
  teamId: null,
  avatarKey: "buddy-1",
};

describe("admin content actions and employee visibility (mock mode)", () => {
  const prevDataSource = process.env.DATA_SOURCE;

  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    process.env.MOCK_DELAY_SCALE = "0";
    vi.clearAllMocks();
    mockRequireRole.mockResolvedValue(adminViewer);
    resetMockState();
    resetMockContentStore();
    resetMockAssignments();
  });

  afterEach(() => {
    process.env.DATA_SOURCE = prevDataSource;
  });

  it("enforces requireAdmin outside try/catch so redirects propagate", async () => {
    mockRequireRole.mockRejectedValueOnce(new Error("NEXT_REDIRECT"));
    await expect(
      updateCategoryAction({
        id: "cat-handling-complaints",
        name: "Updated",
        description: "Updated description",
      }),
    ).rejects.toThrow("NEXT_REDIRECT");
  });

  it("updates category name & description and reflects immediately on employee app", async () => {
    const res = await updateCategoryAction({
      id: "cat-handling-complaints",
      name: "Complaint Mastery",
      description: "De-escalate frustrated customers with warmth and ownership.",
    });

    expect(res).toEqual({ ok: true, id: "cat-handling-complaints" });

    const employeeCats = await mockTrainingRepo.listCategories("u-me");
    const hc = employeeCats.find((c) => c.key === "handling-complaints");
    expect(hc?.name).toBe("Complaint Mastery");
    expect(hc?.description).toBe(
      "De-escalate frustrated customers with warmth and ownership.",
    );

    const home = await mockHomeRepo.getHome("u-me");
    expect(
      home.categories.find((c) => c.key === "handling-complaints")?.name,
    ).toBe("Complaint Mastery");

    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/categories");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/training");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/training/handling-complaints");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
  });

  it("generates new choice ids that sort strictly after existing ids in admin order", () => {
    const existing = ["sc-hc-1-s1-c1", "sc-hc-1-s1-c2", "sc-hc-1-s1-c3"];
    const firstBatch = generateOrderedChoiceIds(existing, "sc-hc-1-s1", 2);
    expect(firstBatch).toHaveLength(2);
    expect(firstBatch[0]! > existing[2]!).toBe(true);
    expect(firstBatch[1]! > firstBatch[0]!).toBe(true);

    const secondBatch = generateOrderedChoiceIds(
      [...existing, ...firstBatch],
      "sc-hc-1-s1",
      1,
    );
    expect(secondBatch[0]! > firstBatch[1]!).toBe(true);
  });

  it("creates a draft, saves steps/choices in place, swaps published scenario, and updates employee path & daily challenge", async () => {
    // Create draft in handling-complaints level 3 (where sc-hc-3 is currently published)
    const draftRes = await createScenarioDraftAction({
      title: "Billing [dispute] escalation",
      categoryId: "cat-handling-complaints",
      level: 3,
      difficulty: "INTERMEDIATE",
      xpReward: 75,
      situation: "Customer sees an unfamiliar subscription renewal fee.",
    });
    expect(draftRes.ok).toBe(true);
    if (!draftRes.ok || !draftRes.id) return;

    const draftId = draftRes.id;

    // Draft should NOT appear in employee level path
    const pathBefore = await mockTrainingRepo.getLevelPath(
      "u-me",
      "handling-complaints",
    );
    expect(pathBefore.find((n) => n.level === 3)?.scenarioId).toBe("sc-hc-3");
    await expect(mockTrainingRepo.getGuidedScenario(draftId)).rejects.toThrow();

    // Save two steps with clientKey link from step 1 -> step 2
    const saveRes = await saveScenarioAction({
      id: draftId,
      title: "Billing [dispute] escalation",
      situation: "Customer sees an unfamiliar subscription renewal fee.",
      categoryId: "cat-handling-complaints",
      level: 3,
      difficulty: "INTERMEDIATE",
      xpReward: 75,
      steps: [
        {
          clientKey: "temp-s1",
          customerMessage: "Why was I charged for renewal?",
          choices: [
            {
              text: "I understand your concern, let me check your billing log now.",
              rating: "BEST",
              points: 10,
              feedback: "Best. Empathetic and proactive.",
              nextStepKey: "temp-s2",
            },
            {
              text: "That is an automatic renewal.",
              rating: "POOR",
              points: 0,
              feedback: "Poor. Dismissive.",
              nextStepKey: "temp-s2",
            },
          ],
        },
        {
          clientKey: "temp-s2",
          customerMessage: "Please reverse it right now.",
          choices: [
            {
              text: "Done! Your refund reference is #4421.",
              rating: "BEST",
              points: 10,
              feedback: "Best. Clear confirmation.",
              nextStepKey: null,
            },
            {
              text: "Wait 7 days.",
              rating: "OKAY",
              points: 5,
              feedback: "Okay. Needs clearer timeline.",
              nextStepKey: null,
            },
          ],
        },
      ],
    });
    expect(saveRes).toEqual({ ok: true, id: draftId });

    // Publish draft -> swaps out sc-hc-3 atomically
    const pubRes = await setScenarioPublishedAction({
      id: draftId,
      isPublished: true,
    });
    expect(pubRes).toEqual({ ok: true, id: draftId });

    const dir = await loadAdminScenariosDirectory();
    expect(dir.scenarios.find((s) => s.id === draftId)?.isPublished).toBe(true);
    expect(dir.scenarios.find((s) => s.id === "sc-hc-3")?.isPublished).toBe(false);

    // Employee level path & Home Today's Challenge now use the new scenario
    const pathAfter = await mockTrainingRepo.getLevelPath(
      "u-me",
      "handling-complaints",
    );
    expect(pathAfter.find((n) => n.level === 3)?.scenarioId).toBe(draftId);
    expect(pathAfter.find((n) => n.level === 3)?.title).toBe(
      "Billing [dispute] escalation",
    );

    const homeAfter = await mockHomeRepo.getHome("u-me");
    expect(homeAfter.challenge.scenario.id).toBe(draftId);
    expect(homeAfter.challenge.scenario.title).toBe(
      "Billing [dispute] escalation",
    );

    // Playing the new scenario works and preserves choice order when appending a 3rd choice
    const editorBefore = await loadAdminScenarioEditor(draftId);
    const step1 = editorBefore!.scenario.steps[0]!;
    const step2 = editorBefore!.scenario.steps[1]!;
    const c1 = step1.choices[0]!;
    const c2 = step1.choices[1]!;

    const appendSave = await saveScenarioAction({
      id: draftId,
      title: "Billing [dispute] escalation v2",
      situation: "Updated situation text.",
      categoryId: "cat-handling-complaints",
      level: 3,
      difficulty: "INTERMEDIATE",
      xpReward: 75,
      steps: [
        {
          id: step1.id,
          clientKey: step1.id,
          customerMessage: step1.customerMessage,
          choices: [
            {
              id: c1.id,
              text: c1.text,
              rating: c1.rating,
              points: c1.points,
              feedback: c1.feedback,
              nextStepKey: step2.id,
            },
            {
              id: c2.id,
              text: c2.text,
              rating: c2.rating,
              points: c2.points,
              feedback: c2.feedback,
              nextStepKey: step2.id,
            },
            {
              text: "Newly appended third choice",
              rating: "OKAY",
              points: 5,
              feedback: "Okay.",
              nextStepKey: step2.id,
            },
          ],
        },
        {
          id: step2.id,
          clientKey: step2.id,
          customerMessage: step2.customerMessage,
          choices: step2.choices.map((c) => ({
            id: c.id,
            text: c.text,
            rating: c.rating,
            points: c.points,
            feedback: c.feedback,
            nextStepKey: null,
          })),
        },
      ],
    });
    expect(appendSave).toEqual({ ok: true, id: draftId });

    const guided = await mockTrainingRepo.getGuidedScenario(draftId);
    expect(guided.title).toBe("Billing [dispute] escalation v2");
    expect(guided.steps[0]!.id).toBe(step1.id);
    expect(guided.steps[0]!.choices.map((c) => c.text)).toEqual([
      c1.text,
      c2.text,
      "Newly appended third choice",
    ]);
    expect(guided.steps[0]!.choices[0]!.id).toBe(c1.id);
    expect(guided.steps[0]!.choices[1]!.id).toBe(c2.id);
  });

  it("blocks unpublishing, deleting, or moving the only published scenario in a slot", async () => {
    const unpubRes = await setScenarioPublishedAction({
      id: "sc-hc-1",
      isPublished: false,
    });
    expect(unpubRes.ok).toBe(false);
    if (!unpubRes.ok) {
      expect(unpubRes.error).toContain("only published");
    }

    const delRes = await deleteScenarioAction({ id: "sc-hc-1" });
    expect(delRes.ok).toBe(false);
    if (!delRes.ok) {
      expect(delRes.error).toContain("only published");
    }

    const editor = await loadAdminScenarioEditor("sc-hc-1");
    const sc = editor!.scenario;
    const moveRes = await saveScenarioAction({
      id: sc.id,
      title: sc.title,
      situation: sc.situation,
      categoryId: sc.categoryId,
      level: 2,
      difficulty: sc.difficulty,
      xpReward: sc.xpReward,
      steps: sc.steps.map((st) => ({
        id: st.id,
        clientKey: st.id,
        customerMessage: st.customerMessage,
        choices: st.choices.map((c) => ({
          id: c.id,
          text: c.text,
          rating: c.rating,
          points: c.points,
          feedback: c.feedback,
          nextStepKey: c.nextStepId,
        })),
      })),
    });
    expect(moveRes.ok).toBe(false);
    if (!moveRes.ok) {
      expect(moveRes.error).toContain("only published");
    }
  });

  it("blocks deleting a scenario with attempts and blocks removing steps/choices with answers", async () => {
    // Employee answers sc-hc-1 step 1 choice 1
    const start = await mockTrainingRepo.startAttempt("u-me", "sc-hc-1");
    await mockTrainingRepo.answerStep(
      "u-me",
      start.attemptId,
      start.firstStepId,
      "sc-hc-1-s1-c1",
    );

    const editor = await loadAdminScenarioEditor("sc-hc-1");
    const sc = editor!.scenario;
    expect(sc.attemptCount).toBe(1);
    expect(sc.steps[0]!.answerCount).toBe(1);
    expect(sc.steps[0]!.choices[0]!.answerCount).toBe(1);

    // Try removing the answered choice
    const removeChoiceRes = await saveScenarioAction({
      id: sc.id,
      title: sc.title,
      situation: sc.situation,
      categoryId: sc.categoryId,
      level: sc.level,
      difficulty: sc.difficulty,
      xpReward: sc.xpReward,
      steps: [
        {
          id: sc.steps[0]!.id,
          clientKey: sc.steps[0]!.id,
          customerMessage: sc.steps[0]!.customerMessage,
          choices: sc.steps[0]!.choices.slice(1).map((c) => ({
            id: c.id,
            text: c.text,
            rating: c.rating,
            points: c.points,
            feedback: c.feedback,
            nextStepKey: c.nextStepId,
          })),
        },
      ],
    });
    expect(removeChoiceRes.ok).toBe(false);
    if (!removeChoiceRes.ok) {
      expect(removeChoiceRes.error).toContain("employee answers");
    }

    // Even if sc-hc-1 is swapped to draft, deleting it must be blocked because it has attempts
    updateMockScenario("sc-hc-1", { isPublished: false });
    const delRes = await deleteScenarioAction({ id: "sc-hc-1" });
    expect(delRes.ok).toBe(false);
    if (!delRes.ok) {
      expect(delRes.error).toContain("employee attempts");
    }
  });

  it("validates nextStepId targets and rejects cycles and removed step references", async () => {
    const draftRes = await createScenarioDraftAction({
      title: "Cycle test scenario",
      categoryId: "cat-customer-queries",
      level: 2,
      difficulty: "BEGINNER",
      xpReward: 40,
      situation: "Testing step graph validation.",
    });
    expect(draftRes.ok).toBe(true);
    if (!draftRes.ok || !draftRes.id) return;

    // Self-loop / cycle
    const cycleRes = await saveScenarioAction({
      id: draftRes.id,
      title: "Cycle test scenario",
      situation: "Testing step graph validation.",
      categoryId: "cat-customer-queries",
      level: 2,
      difficulty: "BEGINNER",
      xpReward: 40,
      steps: [
        {
          clientKey: "s1",
          customerMessage: "Step 1",
          choices: [
            {
              text: "To step 2",
              rating: "BEST",
              points: 10,
              feedback: "Good",
              nextStepKey: "s2",
            },
            {
              text: "End",
              rating: "POOR",
              points: 0,
              feedback: "Poor",
              nextStepKey: null,
            },
          ],
        },
        {
          clientKey: "s2",
          customerMessage: "Step 2",
          choices: [
            {
              text: "Loop back to step 1",
              rating: "BEST",
              points: 10,
              feedback: "Loop",
              nextStepKey: "s1",
            },
            {
              text: "End",
              rating: "POOR",
              points: 0,
              feedback: "Poor",
              nextStepKey: null,
            },
          ],
        },
      ],
    });
    expect(cycleRes.ok).toBe(false);
    if (!cycleRes.ok) {
      expect(cycleRes.error).toContain("cycle");
    }

    // Reference to missing / removed step
    const missingRefRes = await saveScenarioAction({
      id: draftRes.id,
      title: "Cycle test scenario",
      situation: "Testing step graph validation.",
      categoryId: "cat-customer-queries",
      level: 2,
      difficulty: "BEGINNER",
      xpReward: 40,
      steps: [
        {
          clientKey: "s1",
          customerMessage: "Step 1",
          choices: [
            {
              text: "To removed step",
              rating: "BEST",
              points: 10,
              feedback: "Good",
              nextStepKey: "removed-step-id",
            },
            {
              text: "End",
              rating: "POOR",
              points: 0,
              feedback: "Poor",
              nextStepKey: null,
            },
          ],
        },
      ],
    });
    expect(missingRefRes.ok).toBe(false);
    if (!missingRefRes.ok) {
      expect(missingRefRes.error).toContain("does not exist");
    }
  });

  it("enforces publishable scenario rules (1+ step, 2+ choices, BEST with highest points)", async () => {
    const draftRes = await createScenarioDraftAction({
      title: "Publish rules test",
      categoryId: "cat-problem-solving",
      level: 1,
      difficulty: "BEGINNER",
      xpReward: 40,
      situation: "Testing publish rules.",
    });
    expect(draftRes.ok).toBe(true);
    if (!draftRes.ok || !draftRes.id) return;

    // 0 steps cannot publish
    const zeroSteps = await setScenarioPublishedAction({
      id: draftRes.id,
      isPublished: true,
    });
    expect(zeroSteps.ok).toBe(false);

    // 1 step with only 1 choice cannot publish
    await saveScenarioAction({
      id: draftRes.id,
      title: "Publish rules test",
      situation: "Testing publish rules.",
      categoryId: "cat-problem-solving",
      level: 1,
      difficulty: "BEGINNER",
      xpReward: 40,
      steps: [
        {
          clientKey: "s1",
          customerMessage: "Hello?",
          choices: [
            {
              text: "Only choice",
              rating: "BEST",
              points: 10,
              feedback: "Good",
              nextStepKey: null,
            },
          ],
        },
      ],
    });
    const oneChoice = await setScenarioPublishedAction({
      id: draftRes.id,
      isPublished: true,
    });
    expect(oneChoice.ok).toBe(false);

    // 2 choices where POOR has higher points than BEST cannot publish
    await saveScenarioAction({
      id: draftRes.id,
      title: "Publish rules test",
      situation: "Testing publish rules.",
      categoryId: "cat-problem-solving",
      level: 1,
      difficulty: "BEGINNER",
      xpReward: 40,
      steps: [
        {
          clientKey: "s1",
          customerMessage: "Hello?",
          choices: [
            {
              text: "Best choice",
              rating: "BEST",
              points: 5,
              feedback: "Good",
              nextStepKey: null,
            },
            {
              text: "Poor choice with higher points",
              rating: "POOR",
              points: 15,
              feedback: "Bad",
              nextStepKey: null,
            },
          ],
        },
      ],
    });
    const badPoints = await setScenarioPublishedAction({
      id: draftRes.id,
      isPublished: true,
    });
    expect(badPoints.ok).toBe(false);
    if (!badPoints.ok) {
      expect(badPoints.error).toContain("highest points");
    }

    // Categories loader returns the 4 categories
    const cats = await loadAdminCategories();
    expect(cats).toHaveLength(4);
  });

  it("moves active assignments to replacement scenario on publish, skips past-due, and dedupes per team", async () => {
    const today = todayISO();
    // Seed: assign-mock-1 (team-support-a -> sc-hc-1, due +4d)
    // Add a past-due assignment on team-support-b -> sc-hc-1 (must NOT move)
    const pastDue = addMockAssignment("team-support-b", "sc-hc-1", addDays(today, -2));

    const draftRes = await createScenarioDraftAction({
      title: "Replacement Level 1",
      categoryId: "cat-handling-complaints",
      level: 1,
      difficulty: "BEGINNER",
      xpReward: 50,
      situation: "Replacement situation.",
    });
    expect(draftRes.ok).toBe(true);
    if (!draftRes.ok || !draftRes.id) return;

    await saveScenarioAction({
      id: draftRes.id,
      title: "Replacement Level 1",
      situation: "Replacement situation.",
      categoryId: "cat-handling-complaints",
      level: 1,
      difficulty: "BEGINNER",
      xpReward: 50,
      steps: [
        {
          clientKey: "s1",
          customerMessage: "Help!",
          choices: [
            {
              text: "I will fix this right away.",
              rating: "BEST",
              points: 10,
              feedback: "Best.",
              nextStepKey: null,
            },
            {
              text: "Not my problem.",
              rating: "POOR",
              points: 0,
              feedback: "Poor.",
              nextStepKey: null,
            },
          ],
        },
      ],
    });

    // Also simulate team-support-a already having an active assignment to draftRes.id
    // and team-support-b having an active assignment to sc-hc-1
    const dupOnTeamA = addMockAssignment("team-support-a", draftRes.id, addDays(today, 2));
    const activeOnTeamB = addMockAssignment("team-support-b", "sc-hc-1", today);

    const pubRes = await setScenarioPublishedAction({
      id: draftRes.id,
      isPublished: true,
    });
    expect(pubRes).toEqual({ ok: true, id: draftRes.id });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/assignments");

    // Team A had assign-mock-1 (sc-hc-1) + dupOnTeamA (draftRes.id): only 1 active remains on draftRes.id
    const teamAAfter = listMockAssignmentsForTeam("team-support-a").filter(
      (a) => a.scenarioId === draftRes.id || a.scenarioId === "sc-hc-1",
    );
    expect(teamAAfter).toHaveLength(1);
    expect(teamAAfter[0]!.id).toBe(dupOnTeamA.id);
    expect(teamAAfter[0]!.scenarioId).toBe(draftRes.id);

    // Team B: activeOnTeamB (due today) moved to draftRes.id; pastDue stayed on sc-hc-1
    const teamBAfter = listMockAssignmentsForTeam("team-support-b");
    expect(teamBAfter.find((a) => a.id === activeOnTeamB.id)?.scenarioId).toBe(
      draftRes.id,
    );
    expect(teamBAfter.find((a) => a.id === pastDue.id)?.scenarioId).toBe(
      "sc-hc-1",
    );
  });
});
