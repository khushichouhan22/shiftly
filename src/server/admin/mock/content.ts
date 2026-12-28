import {
  BOSS_PERSONAS,
  CATEGORY_DEFS,
  GUIDED_SCENARIOS,
} from "@/data/mock/data";
import { ChoiceRating, Difficulty } from "@/generated/prisma/client";
import type { ColorToken, Rating, Difficulty as LibDifficulty } from "@/lib/types";

export interface MockAdminCategory {
  id: string;
  slug: string;
  name: string;
  colorToken: ColorToken;
  objectKey: string;
  description: string;
  order: number;
  createdAt: string;
}

export interface MockAdminChoice {
  id: string;
  stepId: string;
  text: string;
  rating: ChoiceRating;
  points: number;
  feedback: string;
  nextStepId: string | null;
}

export interface MockAdminScenarioStep {
  id: string;
  scenarioId: string;
  order: number;
  customerMessage: string;
  choices: MockAdminChoice[];
}

export interface MockAdminScenario {
  id: string;
  categoryId: string;
  level: number;
  title: string;
  situation: string;
  difficulty: Difficulty;
  xpReward: number;
  isPublished: boolean;
  createdAt: string;
  steps: MockAdminScenarioStep[];
}

export interface MockAdminBossPersona {
  id: string;
  categoryId: string;
  name: string;
  problem: string;
  startMood: number;
  hiddenGoal: string;
  systemPrompt: string;
  xpReward: number;
  createdAt: string;
}

export interface MockContentStore {
  categories: MockAdminCategory[];
  scenarios: MockAdminScenario[];
  bossPersonas: MockAdminBossPersona[];
  seq: number;
}

const g = globalThis as { __shiftlyMockAdminContent?: MockContentStore };

const RATING_MAP: Record<Rating, ChoiceRating> = {
  best: ChoiceRating.BEST,
  okay: ChoiceRating.OKAY,
  poor: ChoiceRating.POOR,
};

const DIFFICULTY_MAP: Record<LibDifficulty, Difficulty> = {
  beginner: Difficulty.BEGINNER,
  intermediate: Difficulty.INTERMEDIATE,
};

function buildSeedContentStore(): MockContentStore {
  const baseCreatedAt = "2026-11-01T09:00:00.000Z";
  const categoryIdBySlug = new Map<string, string>();

  const categories: MockAdminCategory[] = CATEGORY_DEFS.map((def, idx) => {
    const id = `cat-${def.key}`;
    categoryIdBySlug.set(def.key, id);
    return {
      id,
      slug: def.key,
      name: def.name,
      colorToken: def.colorToken,
      objectKey: def.objectKey,
      description: def.description,
      order: idx + 1,
      createdAt: baseCreatedAt,
    };
  });

  const scenarios: MockAdminScenario[] = GUIDED_SCENARIOS.map((sc) => {
    const categoryId = categoryIdBySlug.get(sc.categoryKey) ?? categories[0]!.id;
    return {
      id: sc.id,
      categoryId,
      level: sc.level,
      title: sc.title,
      situation: sc.situation,
      difficulty: DIFFICULTY_MAP[sc.difficulty],
      xpReward: sc.xpReward,
      isPublished: true,
      createdAt: baseCreatedAt,
      steps: sc.steps.map((step, sIdx) => ({
        id: step.id,
        scenarioId: sc.id,
        order: sIdx + 1,
        customerMessage: step.customerMessage,
        choices: step.choices.map((c) => ({
          id: c.id,
          stepId: step.id,
          text: c.text,
          rating: RATING_MAP[c.rating],
          points: c.points,
          feedback: c.feedback,
          nextStepId: c.nextStepId,
        })),
      })),
    };
  });

  const bossPersonas: MockAdminBossPersona[] = BOSS_PERSONAS.map((p) => {
    const categoryId = categoryIdBySlug.get(p.categoryKey) ?? categories[0]!.id;
    return {
      id: p.id,
      categoryId,
      name: p.name,
      problem: p.problem,
      startMood: p.startMood,
      hiddenGoal: p.hiddenGoal,
      systemPrompt: p.systemPrompt,
      xpReward: p.xpReward,
      createdAt: baseCreatedAt,
    };
  });

  return { categories, scenarios, bossPersonas, seq: 1 };
}

export function getMockContentStore(): MockContentStore {
  if (!g.__shiftlyMockAdminContent) {
    g.__shiftlyMockAdminContent = buildSeedContentStore();
  }
  return g.__shiftlyMockAdminContent;
}

export function resetMockContentStore(): void {
  g.__shiftlyMockAdminContent = undefined;
}

export function nextMockContentId(prefix: string): string {
  const store = getMockContentStore();
  store.seq += 1;
  return `${prefix}-${store.seq}`;
}

export function listMockCategories(): MockAdminCategory[] {
  return [...getMockContentStore().categories].sort((a, b) => a.order - b.order);
}

export function getMockCategory(id: string): MockAdminCategory | null {
  return getMockContentStore().categories.find((c) => c.id === id) ?? null;
}

export function createMockCategory(input: {
  slug: string;
  name: string;
  colorToken: ColorToken;
  objectKey: string;
  description: string;
  order: number;
}): MockAdminCategory {
  const store = getMockContentStore();
  const cat: MockAdminCategory = {
    id: nextMockContentId("cat-mock"),
    slug: input.slug.trim(),
    name: input.name.trim(),
    colorToken: input.colorToken,
    objectKey: input.objectKey.trim(),
    description: input.description.trim(),
    order: input.order,
    createdAt: new Date().toISOString(),
  };
  store.categories.push(cat);
  return cat;
}

export function updateMockCategory(
  id: string,
  patch: Partial<
    Pick<
      MockAdminCategory,
      "slug" | "name" | "colorToken" | "objectKey" | "description" | "order"
    >
  >,
): MockAdminCategory | null {
  const store = getMockContentStore();
  const cat = store.categories.find((c) => c.id === id);
  if (!cat) return null;
  if (patch.slug !== undefined) cat.slug = patch.slug.trim();
  if (patch.name !== undefined) cat.name = patch.name.trim();
  if (patch.colorToken !== undefined) cat.colorToken = patch.colorToken;
  if (patch.objectKey !== undefined) cat.objectKey = patch.objectKey.trim();
  if (patch.description !== undefined) cat.description = patch.description.trim();
  if (patch.order !== undefined) cat.order = patch.order;
  return cat;
}

export function deleteMockCategory(id: string): boolean {
  const store = getMockContentStore();
  const idx = store.categories.findIndex((c) => c.id === id);
  if (idx === -1) return false;
  store.categories.splice(idx, 1);
  store.scenarios = store.scenarios.filter((s) => s.categoryId !== id);
  store.bossPersonas = store.bossPersonas.filter((p) => p.categoryId !== id);
  return true;
}

export function listMockScenarios(): MockAdminScenario[] {
  return [...getMockContentStore().scenarios];
}

export function getMockScenario(id: string): MockAdminScenario | null {
  return getMockContentStore().scenarios.find((s) => s.id === id) ?? null;
}

export function createMockScenario(input: {
  categoryId: string;
  level: number;
  title: string;
  situation: string;
  difficulty: Difficulty;
  xpReward: number;
  isPublished?: boolean;
}): MockAdminScenario {
  const store = getMockContentStore();
  const scenario: MockAdminScenario = {
    id: nextMockContentId("sc-mock"),
    categoryId: input.categoryId,
    level: input.level,
    title: input.title.trim(),
    situation: input.situation.trim(),
    difficulty: input.difficulty,
    xpReward: input.xpReward,
    isPublished: input.isPublished ?? true,
    createdAt: new Date().toISOString(),
    steps: [],
  };
  store.scenarios.push(scenario);
  return scenario;
}

export function updateMockScenario(
  id: string,
  patch: Partial<
    Pick<
      MockAdminScenario,
      "categoryId" | "level" | "title" | "situation" | "difficulty" | "xpReward" | "isPublished" | "steps"
    >
  >,
): MockAdminScenario | null {
  const store = getMockContentStore();
  const scenario = store.scenarios.find((s) => s.id === id);
  if (!scenario) return null;
  if (patch.categoryId !== undefined) scenario.categoryId = patch.categoryId;
  if (patch.level !== undefined) scenario.level = patch.level;
  if (patch.title !== undefined) scenario.title = patch.title.trim();
  if (patch.situation !== undefined) scenario.situation = patch.situation.trim();
  if (patch.difficulty !== undefined) scenario.difficulty = patch.difficulty;
  if (patch.xpReward !== undefined) scenario.xpReward = patch.xpReward;
  if (patch.isPublished !== undefined) scenario.isPublished = patch.isPublished;
  if (patch.steps !== undefined) scenario.steps = patch.steps;
  return scenario;
}

export function deleteMockScenario(id: string): boolean {
  const store = getMockContentStore();
  const idx = store.scenarios.findIndex((s) => s.id === id);
  if (idx === -1) return false;
  store.scenarios.splice(idx, 1);
  return true;
}

export function listMockBossPersonas(): MockAdminBossPersona[] {
  return [...getMockContentStore().bossPersonas];
}
