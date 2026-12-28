import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ME_ID, mockHomeRepo, mockLeaderboardRepo } from "@/data/mock";
import { HomeScreen } from "./HomeScreen";

describe("HomeScreen", () => {
  afterEach(() => {
    cleanup();
  });
  it("renders greeting, quests, habits, categories, and leaderboard teaser with real mock data", async () => {
    const data = await mockHomeRepo.getHome(ME_ID);
    const leaderboard = await mockLeaderboardRepo.get(ME_ID, "team", "week");
    const myRank = leaderboard.me;

    render(
      <HomeScreen
        data={data}
        myRank={myRank}
      />,
    );

    // Greeting
    const firstName = data.user.name.split(" ")[0];
    expect(
      screen.getByRole("heading", { level: 1, name: new RegExp(String.raw`Hey,\s*${firstName}\s*\[ready\?\]`, "i") }),
    ).toBeDefined();

    // Quests
    for (const quest of data.quests) {
      expect(screen.getByText(quest.label)).toBeDefined();
    }

    // Habits
    for (const habit of data.habits.items) {
      expect(screen.getByText(habit.title)).toBeDefined();
    }

    // Categories
    for (const category of data.categories) {
      expect(screen.getByRole("heading", { level: 3, name: category.name })).toBeDefined();
    }

    // Leaderboard teaser
    expect(screen.getByText(`You are #${myRank.rank} this week`)).toBeDefined();
  });

  it("renders empty states for quests, habits, and null rank teaser", async () => {
    const data = await mockHomeRepo.getHome(ME_ID);
    const emptyData = {
      ...data,
      quests: [],
      habits: { items: [], firstHabitsProgress: 0.33, slippingCount: 0 },
    };

    render(
      <HomeScreen
        data={emptyData}
        myRank={null}
      />,
    );

    expect(screen.getByText("No quests today")).toBeDefined();
    expect(screen.getByText(/No habits yet/)).toBeDefined();
    expect(screen.getByRole("link", { name: /view habits/i }).getAttribute("href")).toBe("/habits");
    expect(screen.queryByText(/You are #/i)).toBeNull();
  });

  it("shows an assignments card when open or overdue items exist, and hides it when none are open", async () => {
    const data = await mockHomeRepo.getHome(ME_ID);

    const { rerender } = render(
      <HomeScreen
        data={data}
        myRank={null}
        todayIso="2026-12-28"
        assignments={{
          teamName: "Support Alpha",
          items: [
            {
              id: "a1",
              scenarioId: "sc-hc-1",
              title: "The [delayed] birthday parcel",
              categoryKey: "handling-complaints",
              categoryName: "Handling Complaints",
              level: 1,
              dueDate: "2026-12-26",
              status: "overdue",
              scorePct: null,
              locked: false,
            },
            {
              id: "a2",
              scenarioId: "sc-cq-1",
              title: "Product question",
              categoryKey: "customer-queries",
              categoryName: "Customer Queries",
              level: 1,
              dueDate: "2026-12-25",
              status: "done",
              scorePct: 90,
              locked: false,
            },
          ],
        }}
      />,
    );

    const cardLink = screen.getByRole("link", { name: /assigned \[training\]/i });
    expect(cardLink.getAttribute("href")).toBe("/assignments");
    expect(cardLink.textContent).toContain("1 overdue");
    expect(cardLink.textContent).toContain("2 days late");

    // Only done items -> renders nothing
    rerender(
      <HomeScreen
        data={data}
        myRank={null}
        todayIso="2026-12-28"
        assignments={{
          teamName: "Support Alpha",
          items: [
            {
              id: "a2",
              scenarioId: "sc-cq-1",
              title: "Product question",
              categoryKey: "customer-queries",
              categoryName: "Customer Queries",
              level: 1,
              dueDate: "2026-12-25",
              status: "done",
              scorePct: 90,
              locked: false,
            },
          ],
        }}
      />,
    );

    expect(screen.queryByRole("link", { name: /assignments/i })).toBeNull();
    expect(screen.queryByRole("region", { name: "Assigned training" })).toBeNull();
  });
});
