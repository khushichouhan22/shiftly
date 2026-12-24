import { describe, expect, it } from "vitest";
import type { ManagerMemberCategoryRow } from "@/lib/manager";
import {
  bossMoodTone,
  categoryCompletionPct,
  findWeakestMemberCategoryKey,
  formatActivityStatus,
  formatBossChatStatus,
} from "./member-helpers";

describe("member-helpers", () => {
  it("guards against zero totalLevels without returning NaN", () => {
    expect(categoryCompletionPct(0, 0)).toBe(0);
    expect(categoryCompletionPct(3, 0)).toBe(0);
    expect(categoryCompletionPct(2, 5)).toBe(40);
    expect(categoryCompletionPct(8, 5)).toBe(100);
  });

  it("finds the weakest scored category only when at least 2 categories have scores", () => {
    const rows: ManagerMemberCategoryRow[] = [
      {
        categoryKey: "handling-complaints",
        categoryName: "Handling Complaints",
        colorToken: "peach",
        averageScore: null,
        completedLevels: 0,
        totalLevels: 5,
      },
      {
        categoryKey: "customer-queries",
        categoryName: "Customer Queries",
        colorToken: "sky",
        averageScore: 84,
        completedLevels: 3,
        totalLevels: 5,
      },
      {
        categoryKey: "difficult-customers",
        categoryName: "Difficult Customers",
        colorToken: "lav",
        averageScore: 61,
        completedLevels: 2,
        totalLevels: 5,
      },
    ];

    expect(findWeakestMemberCategoryKey(rows)).toBe("difficult-customers");
    expect(findWeakestMemberCategoryKey([rows[0]!, rows[1]!])).toBeNull();
    expect(findWeakestMemberCategoryKey([{ ...rows[0]! }])).toBeNull();
  });

  it("formats activity status in plain English", () => {
    expect(formatActivityStatus(true, null)).toBe("Not active yet");
    expect(formatActivityStatus(false, 0)).toBe("Active today");
    expect(formatActivityStatus(false, 1)).toBe("Active yesterday");
    expect(formatActivityStatus(false, 2)).toBe("Active 2 days ago");
    expect(formatActivityStatus(true, 4)).toBe("Inactive (4 days ago)");
  });

  it("maps boss chat statuses and mood bands", () => {
    expect(formatBossChatStatus("won").label).toBe("Won");
    expect(formatBossChatStatus("lost").label).toBe("Lost");
    expect(formatBossChatStatus("ended").label).toBe("Ended");
    expect(formatBossChatStatus("active").label).toBe("In progress");

    expect(bossMoodTone(20).barClass).toBe("bg-red");
    expect(bossMoodTone(50).barClass).toBe("bg-xp-gold");
    expect(bossMoodTone(85).barClass).toBe("bg-lime");
  });
});
