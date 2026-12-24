import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ManagerAssignmentsData } from "@/lib/manager";
import { todayISO } from "@/lib/time";
import { AssignmentsScreen } from "./AssignmentsScreen";
import { computeDueDateOffset } from "./assignments/assignment-helpers";

function makeSampleData(
  overrides: Partial<ManagerAssignmentsData> = {},
): ManagerAssignmentsData {
  const today = todayISO();
  return {
    viewerRole: "manager",
    teams: [
      { id: "team-a", name: "Support Team A", memberCount: 2 },
      { id: "team-b", name: "Support Team B", memberCount: 3 },
    ],
    activeTeam: { id: "team-a", name: "Support Team A", memberCount: 2 },
    scenarios: [
      {
        id: "sc-1",
        title: "Refund Request",
        categoryName: "Handling Complaints",
        level: 1,
      },
      {
        id: "sc-2",
        title: "Angry Repeat Caller",
        categoryName: "Difficult Customers",
        level: 2,
      },
    ],
    assignments: [
      {
        id: "a-open",
        scenarioId: "sc-1",
        scenarioTitle: "Refund Request",
        categoryKey: "handling-complaints",
        categoryName: "Handling Complaints",
        assignedAt: computeDueDateOffset(today, -2),
        dueDate: computeDueDateOffset(today, 3),
        level: 1,
        isOverdue: false,
        completedCount: 1,
        totalMembers: 2,
        members: [
          {
            id: "m-1",
            name: "Aarohi Deshmukh",
            avatarKey: "buddy-1",
            status: "done",
            completedAt: today,
            bestScore: 92,
          },
          {
            id: "m-2",
            name: "Rohan Mehta",
            avatarKey: "buddy-2",
            status: "pending",
            completedAt: null,
            bestScore: null,
          },
        ],
      },
      {
        id: "a-late",
        scenarioId: "sc-2",
        scenarioTitle: "Angry Repeat Caller",
        categoryKey: "difficult-customers",
        categoryName: "Difficult Customers",
        assignedAt: computeDueDateOffset(today, -10),
        dueDate: computeDueDateOffset(today, -2),
        level: 2,
        isOverdue: true,
        completedCount: 0,
        totalMembers: 2,
        members: [],
      },
      {
        id: "a-done",
        scenarioId: "sc-1",
        scenarioTitle: "Policy Clarify",
        categoryKey: "customer-queries",
        categoryName: "Customer Queries",
        assignedAt: computeDueDateOffset(today, -8),
        dueDate: computeDueDateOffset(today, 1),
        level: 1,
        isOverdue: false,
        completedCount: 2,
        totalMembers: 2,
        members: [],
      },
    ],
    ...overrides,
  };
}

describe("AssignmentsScreen", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders team switcher, compact scenario metadata without Assigned column, filters, and expands member progress", () => {
    render(
      <AssignmentsScreen
        data={makeSampleData()}
        onCreateAssignment={vi.fn().mockResolvedValue({ ok: true })}
        onDeleteAssignment={vi.fn().mockResolvedValue({ ok: true })}
      />,
    );

    const teamNav = screen.getByRole("navigation", { name: "Teams" });
    expect(within(teamNav).getByRole("link", { name: /Support Team A/i }).getAttribute("href")).toBe(
      "/manager/assignments?team=team-a",
    );
    expect(within(teamNav).getByRole("link", { name: /Support Team B/i }).getAttribute("href")).toBe(
      "/manager/assignments?team=team-b",
    );

    // Assigned column removed; compact text shown under title instead
    expect(screen.queryByRole("columnheader", { name: "Assigned" })).toBeNull();
    expect(screen.getByText(/Handling Complaints, level 1 · Assigned/i)).toBeDefined();

    // Filter to Overdue
    fireEvent.click(screen.getByRole("button", { name: /Overdue/i }));
    expect(screen.queryByText("Refund Request")).toBeNull();
    expect(screen.getByText("Angry Repeat Caller")).toBeDefined();

    // Filter back to All and expand Refund Request row
    fireEvent.click(screen.getByRole("button", { name: /^All/i }));
    const refundRow = screen.getByText("Refund Request").closest("tr")!;
    const expandBtn = within(refundRow).getByRole("button", { name: "Members" });
    expect(expandBtn.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(expandBtn);
    expect(expandBtn.getAttribute("aria-expanded")).toBe("true");

    const memberLink = screen.getByRole("link", { name: "Aarohi Deshmukh" });
    expect(memberLink.getAttribute("href")).toBe("/manager/members/m-1");
    expect(screen.getByText("92%")).toBeDefined();
    expect(screen.getByText("No score yet")).toBeDefined();
    expect(screen.getByText("Not finished")).toBeDefined();
  });

  it("keeps success notice when revalidated data arrives, and resets form and expanded rows on team switch", async () => {
    const today = todayISO();
    const initial = makeSampleData();
    const onCreate = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: "Team limit reached" })
      .mockRejectedValueOnce(new Error("Network offline"))
      .mockResolvedValueOnce({ ok: true, id: "a-new" });

    const { rerender } = render(
      <AssignmentsScreen
        data={initial}
        onCreateAssignment={onCreate}
        onDeleteAssignment={vi.fn().mockResolvedValue({ ok: true })}
      />,
    );

    const select = screen.getByLabelText("Scenario") as HTMLSelectElement;
    expect(select.querySelectorAll("optgroup")).toHaveLength(2);

    fireEvent.change(select, { target: { value: "sc-2" } });
    fireEvent.click(screen.getByRole("button", { name: "2 weeks" }));

    const dateInput = screen.getByLabelText("Due date") as HTMLInputElement;
    expect(dateInput.value).toBe(computeDueDateOffset(today, 14));
    expect(dateInput.min).toBe(today);

    // 1. Server returned ok: false
    fireEvent.click(screen.getByRole("button", { name: "Assign scenario" }));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Team limit reached");
    });

    // 2. Thrown error
    fireEvent.click(screen.getByRole("button", { name: "Assign scenario" }));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Network offline");
    });

    // 3. Success
    fireEvent.click(screen.getByRole("button", { name: "Assign scenario" }));
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toContain("Angry Repeat Caller");
    });
    expect(onCreate).toHaveBeenCalledWith({
      teamId: "team-a",
      scenarioId: "sc-2",
      dueDate: computeDueDateOffset(today, 14),
    });

    // Expand a row, then simulate server revalidation returning updated assignments for same team
    const refundRow = screen.getByText("Refund Request").closest("tr")!;
    fireEvent.click(within(refundRow).getByRole("button", { name: "Members" }));
    expect(screen.getByRole("link", { name: "Aarohi Deshmukh" })).toBeDefined();

    rerender(
      <AssignmentsScreen
        data={makeSampleData({
          assignments: [
            ...initial.assignments,
            {
              id: "a-new",
              scenarioId: "sc-2",
              scenarioTitle: "New From Server",
              categoryKey: "difficult-customers",
              categoryName: "Difficult Customers",
              assignedAt: today,
              dueDate: computeDueDateOffset(today, 14),
              level: 2,
              isOverdue: false,
              completedCount: 0,
              totalMembers: 2,
              members: [],
            },
          ],
        })}
        onCreateAssignment={onCreate}
        onDeleteAssignment={vi.fn().mockResolvedValue({ ok: true })}
      />,
    );

    // New server assignment renders and success message stays visible
    expect(screen.getByText("New From Server")).toBeDefined();
    expect(screen.getByRole("status").textContent).toContain("Angry Repeat Caller");

    // Switch to team-b: form success message and expanded rows reset
    rerender(
      <AssignmentsScreen
        data={makeSampleData({
          activeTeam: { id: "team-b", name: "Support Team B", memberCount: 3 },
        })}
        onCreateAssignment={onCreate}
        onDeleteAssignment={vi.fn().mockResolvedValue({ ok: true })}
      />,
    );

    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("link", { name: "Aarohi Deshmukh" })).toBeNull();
    expect((screen.getByLabelText("Due date") as HTMLInputElement).value).toBe(
      computeDueDateOffset(today, 7),
    );
  });

  it("asks for inline delete confirmation and shows errors when delete fails or throws", async () => {
    const onDelete = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: "Cannot delete locked item" })
      .mockRejectedValueOnce(new Error("Server unavailable"))
      .mockResolvedValueOnce({ ok: true });

    render(
      <AssignmentsScreen
        data={makeSampleData({
          assignments: [makeSampleData().assignments[0]!],
        })}
        onCreateAssignment={vi.fn().mockResolvedValue({ ok: true })}
        onDeleteAssignment={onDelete}
      />,
    );

    // Open inline confirm then cancel with Keep
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.getByText("Remove?")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Keep" }));
    expect(onDelete).not.toHaveBeenCalled();

    // Confirm -> ok: false keeps row and shows error
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Cannot delete locked item");
    });
    expect(screen.getByText("Refund Request")).toBeDefined();

    // Confirm -> thrown error shows error
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Server unavailable");
    });

    // Confirm -> ok: true triggers delete callback
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    await waitFor(() => {
      expect(onDelete).toHaveBeenCalledTimes(3);
    });
  });

  it("renders friendly empty state when a team has no assignments", () => {
    render(
      <AssignmentsScreen
        data={makeSampleData({ assignments: [] })}
        onCreateAssignment={vi.fn().mockResolvedValue({ ok: true })}
        onDeleteAssignment={vi.fn().mockResolvedValue({ ok: true })}
      />,
    );

    expect(screen.getByText("No assignments yet")).toBeDefined();
    expect(screen.getByRole("button", { name: "Assign scenario" })).toBeDefined();
  });

  it("renders single empty state and hides the form when viewer has no team", () => {
    render(
      <AssignmentsScreen
        data={makeSampleData({
          teams: [],
          activeTeam: { id: "", name: "No assigned team", memberCount: 0 },
          assignments: [],
        })}
        onCreateAssignment={vi.fn().mockResolvedValue({ ok: true })}
        onDeleteAssignment={vi.fn().mockResolvedValue({ ok: true })}
      />,
    );

    expect(
      screen.getByText("No team yet. Ask an admin to give you a team."),
    ).toBeDefined();
    expect(screen.queryByRole("button", { name: "Assign scenario" })).toBeNull();
    expect(screen.queryByText("No assignments yet")).toBeNull();
  });
});
