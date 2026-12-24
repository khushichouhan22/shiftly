import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ManagerMemberDetailData } from "@/lib/manager";
import { MemberDetailScreen } from "./MemberDetailScreen";

function makeMemberDetail(
  overrides: Partial<ManagerMemberDetailData> = {},
): ManagerMemberDetailData {
  return {
    teamId: "team-a",
    teamName: "Support Team A",
    member: {
      id: "u-1",
      name: "Aarohi Deshmukh",
      email: "aarohi@shiftly.demo",
      avatarKey: "buddy-1",
      level: 4,
      xp: 1240,
      weeklyXp: 230,
      currentStreak: 6,
      bestStreak: 12,
      lastActiveDate: "2026-12-24",
      daysSinceActive: 0,
      inactive: false,
      scenariosCompleted: 7,
      averageScore: 84,
      bossWins: 2,
      activeHabitsCount: 2,
      solidHabitsCount: 1,
      slippingHabitsCount: 1,
    },
    categoryScores: [
      {
        categoryKey: "handling-complaints",
        categoryName: "Handling Complaints",
        colorToken: "peach",
        averageScore: 91,
        completedLevels: 4,
        totalLevels: 5,
      },
      {
        categoryKey: "difficult-customers",
        categoryName: "Difficult Customers",
        colorToken: "lav",
        averageScore: 58,
        completedLevels: 1,
        totalLevels: 5,
      },
      {
        categoryKey: "customer-queries",
        categoryName: "Customer Queries",
        colorToken: "sky",
        averageScore: null,
        completedLevels: 0,
        totalLevels: 0,
      },
      {
        categoryKey: "problem-solving",
        categoryName: "Problem Solving",
        colorToken: "lime",
        averageScore: 82,
        completedLevels: 2,
        totalLevels: 5,
      },
    ],
    recentAttempts: [
      {
        id: "att-1",
        scenarioTitle: "Late Parcel",
        categoryName: "Handling Complaints",
        score: 92,
        stars: 3,
        xpEarned: 100,
        completedAt: "2026-12-23",
      },
    ],
    habits: [
      {
        key: "trains",
        title: "Trains in the morning",
        stage: "solid",
        status: "on_track",
        currentStreak: 6,
        consistency: 0.85,
      },
      {
        key: "boss-fights",
        title: "Plays boss challenges",
        stage: "forming",
        status: "slipping",
        currentStreak: 0,
        consistency: 0.4,
      },
    ],
    assignments: [
      {
        id: "as-1",
        scenarioTitle: "Refund Policy",
        categoryName: "Customer Queries",
        dueDate: "2026-12-28",
        completed: true,
        isOverdue: false,
      },
      {
        id: "as-2",
        scenarioTitle: "Angry Escalation",
        categoryName: "Difficult Customers",
        dueDate: "2026-12-20",
        completed: false,
        isOverdue: true,
      },
    ],
    bossChats: [
      {
        id: "chat-1",
        personaName: "Vikram Nair",
        categoryName: "Difficult Customers",
        status: "won",
        stars: 3,
        xpEarned: 150,
        startedAt: "2026-12-22",
        turns: [
          {
            id: "turn-1",
            employeeMessage: "I understand how frustrating that delay is.",
            customerReply: "Thanks for actually listening to me.",
            moodAfter: 78,
            feedback: "Strong empathy opening and clear ownership.",
            scores: {
              empathy: 9,
              ownership: 8,
              clarity: 8,
              solution: 7,
              tone: 9,
            },
          },
        ],
      },
      {
        id: "chat-2",
        personaName: "Meera Kapoor",
        categoryName: "Handling Complaints",
        status: "ended",
        stars: null,
        xpEarned: null,
        startedAt: "2026-12-19",
        turns: [
          {
            id: "turn-2",
            employeeMessage: "Let me check your tracking number now.",
            customerReply: "Please hurry, I need this today.",
            moodAfter: 45,
            feedback: "Acknowledge the urgency before checking details.",
            scores: {
              empathy: 5,
              ownership: 7,
              clarity: 8,
              solution: 6,
              tone: 7,
            },
          },
        ],
      },
    ],
    ...overrides,
  };
}

describe("MemberDetailScreen", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders back link, single activity chip, header stats, zero-safe skills, weakest mark, habits, and assignments", () => {
    render(<MemberDetailScreen data={makeMemberDetail()} />);

    const backLink = screen.getByRole("link", { name: /Back to Support Team A/i });
    expect(backLink.getAttribute("href")).toBe("/manager?team=team-a");

    // Activity status appears once (chip inside header band)
    expect(screen.getAllByText("Active today")).toHaveLength(1);

    expect(screen.getByText("230 XP")).toBeDefined();
    expect(screen.getByText("84%")).toBeDefined();
    expect(screen.getByText("6 days")).toBeDefined();
    expect(screen.getByText("best 12")).toBeDefined();
    expect(screen.getByText("Weakest area")).toBeDefined();
    expect(screen.getByText("0/0 levels")).toBeDefined();
    expect(screen.getByText("No score yet")).toBeDefined();

    // Habits & assignments
    expect(screen.getByText("Slipping")).toBeDefined();
    expect(screen.getByText("On track")).toBeDefined();
    expect(screen.getByText("Done")).toBeDefined();
    expect(screen.getByText("Overdue")).toBeDefined();

    // Recent training table
    expect(screen.getByText("Late Parcel")).toBeDefined();
    expect(screen.getByText("+100 XP")).toBeDefined();
  });

  it("hides 'Weakest area' when fewer than 2 categories have scores and shows 'No score yet' for null averageScore", () => {
    const data = makeMemberDetail({
      member: {
        ...makeMemberDetail().member,
        averageScore: null,
      },
      categoryScores: [
        {
          categoryKey: "handling-complaints",
          categoryName: "Handling Complaints",
          colorToken: "peach",
          averageScore: 76,
          completedLevels: 1,
          totalLevels: 5,
        },
        {
          categoryKey: "customer-queries",
          categoryName: "Customer Queries",
          colorToken: "sky",
          averageScore: null,
          completedLevels: 0,
          totalLevels: 5,
        },
      ],
    });
    render(<MemberDetailScreen data={data} />);

    expect(screen.queryByText("Weakest area")).toBeNull();
    const avgScoreTile = screen.getByText("Average score").closest("div")!;
    expect(avgScoreTile.textContent).toContain("No score yet");
    expect(avgScoreTile.textContent).not.toContain("0%");
    expect(screen.getAllByText("No score yet").length).toBeGreaterThanOrEqual(2);
  });

  it("renders boss chats, switches selected conversation, and expands AI coach notes", () => {
    render(<MemberDetailScreen data={makeMemberDetail()} />);

    expect(
      screen.getByText("Employees' practice chats are visible to their manager."),
    ).toBeDefined();

    const transcript = screen.getByRole("region", {
      name: "Transcript with Vikram Nair",
    });
    expect(transcript.getAttribute("tabindex")).toBe("0");
    expect(
      screen.getByText("I understand how frustrating that delay is."),
    ).toBeDefined();

    // Expand AI coach notes
    const notesBtn = screen.getByRole("button", { name: "AI coach notes" });
    expect(notesBtn.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(notesBtn);
    expect(notesBtn.getAttribute("aria-expanded")).toBe("true");
    expect(
      screen.getByText("Strong empathy opening and clear ownership."),
    ).toBeDefined();
    expect(screen.getByText("Empathy")).toBeDefined();
    expect(screen.getByText("Ownership")).toBeDefined();
    expect(screen.getByText("Clarity")).toBeDefined();
    expect(screen.getByText("Solution")).toBeDefined();
    expect(screen.getByText("Tone")).toBeDefined();
    expect(screen.getAllByText("9/10")).toHaveLength(2);
    expect(screen.getAllByText("8/10")).toHaveLength(2);
    expect(screen.getByText("7/10")).toBeDefined();

    // Switch to second boss chat
    fireEvent.click(screen.getByRole("button", { name: /Meera Kapoor/i }));
    expect(
      screen.getByRole("region", { name: "Transcript with Meera Kapoor" }),
    ).toBeDefined();
    expect(
      screen.getByText("Let me check your tracking number now."),
    ).toBeDefined();
  });

  it("renders empty states for recent attempts, habits, assignments, and boss chats", () => {
    render(
      <MemberDetailScreen
        data={makeMemberDetail({
          recentAttempts: [],
          habits: [],
          assignments: [],
          bossChats: [],
        })}
      />,
    );

    expect(screen.getByText("No completed scenario attempts yet.")).toBeDefined();
    expect(screen.getByText(/No habits formed yet/i)).toBeDefined();
    expect(screen.getByText("No assignments for this team yet.")).toBeDefined();
    expect(screen.getByText("No boss chats recorded yet")).toBeDefined();
  });
});
