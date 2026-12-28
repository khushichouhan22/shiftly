import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CoachNote } from "@/lib/types";

vi.mock("server-only", () => ({}));

const mockGetCoachNote = vi.fn<(userId: string) => Promise<CoachNote>>();
vi.mock("@/server/coach", () => ({
  getCoachNote: (userId: string) => mockGetCoachNote(userId),
}));

import { realHabitRepo } from "./repository";

describe("realHabitRepo.getCoachNote delegation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("delegates directly to getCoachNote from @/server/coach", async () => {
    const expected: CoachNote = {
      isoWeek: "2026-W53",
      lines: ["Line 1", "Line 2", "Line 3"],
      source: "ai",
      generatedAt: "2026-12-28T10:00:00.000Z",
    };
    mockGetCoachNote.mockResolvedValue(expected);

    const note = await realHabitRepo.getCoachNote("u-1");
    expect(mockGetCoachNote).toHaveBeenCalledExactlyOnceWith("u-1");
    expect(note).toEqual(expected);
  });
});
