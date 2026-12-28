import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { MyAssignmentsView } from "@/lib/assignments";
import { AssignmentsScreen } from "./AssignmentsScreen";
import { formatAssignmentDue } from "./helpers";

const TODAY = "2026-12-28";

const SAMPLE_VIEW: MyAssignmentsView = {
  teamName: "Support Alpha",
  items: [
    {
      id: "asg-overdue",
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
      id: "asg-today",
      scenarioId: "sc-cq-2",
      title: "Check the [order] status",
      categoryKey: "customer-queries",
      categoryName: "Customer Queries",
      level: 2,
      dueDate: "2026-12-28",
      status: "todo",
      scorePct: null,
      locked: false,
    },
    {
      id: "asg-locked",
      scenarioId: "sc-dc-3",
      title: "De-escalate [long] queue anger",
      categoryKey: "difficult-customers",
      categoryName: "Difficult Customers",
      level: 3,
      dueDate: "2026-12-31",
      status: "todo",
      scorePct: null,
      locked: true,
    },
    {
      id: "asg-done",
      scenarioId: "sc-ps-1",
      title: "Solve a [repeated] issue",
      categoryKey: "problem-solving",
      categoryName: "Problem Solving",
      level: 1,
      dueDate: "2026-12-25",
      status: "done",
      scorePct: 92,
      locked: false,
    },
  ],
};

describe("formatAssignmentDue", () => {
  it("formats today, future days, and late days in friendly words", () => {
    expect(formatAssignmentDue("2026-12-28", TODAY, "todo")).toBe("Due today");
    expect(formatAssignmentDue("2026-12-29", TODAY, "todo")).toBe("Due in 1 day");
    expect(formatAssignmentDue("2026-12-31", TODAY, "todo")).toBe("Due in 3 days");
    expect(formatAssignmentDue("2026-12-27", TODAY, "overdue")).toBe("1 day late");
    expect(formatAssignmentDue("2026-12-26", TODAY, "overdue")).toBe("2 days late");
    expect(formatAssignmentDue("2026-12-25", TODAY, "done")).toBe("Due 25 Dec");
  });
});

describe("AssignmentsScreen", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders open, overdue, locked, and done assignments with bracket highlights", () => {
    const { container } = render(
      <AssignmentsScreen view={SAMPLE_VIEW} todayIso={TODAY} />,
    );

    expect(screen.getByText(/Support Alpha/)).toBeDefined();

    // Bracket highlight spans rendered like training/home screens
    const brackets = Array.from(container.querySelectorAll("[data-bracket]")).map(
      (el) => el.textContent,
    );
    expect(brackets).toContain("[delayed]");
    expect(brackets).toContain("[order]");
    expect(brackets).toContain("[long]");
    expect(brackets).toContain("[repeated]");

    // Overdue open item links to /training/<categoryKey>/<level>
    const overdueLink = screen.getByRole("link", {
      name: /The \[delayed\] birthday parcel/i,
    });
    expect(overdueLink.getAttribute("href")).toBe("/training/handling-complaints/1");
    expect(within(overdueLink).getByText("2 days late")).toBeDefined();
    expect(within(overdueLink).getByText("Overdue")).toBeDefined();
    expect(within(overdueLink).getByText("Handling Complaints · Level 1")).toBeDefined();

    // Due today open item
    const todayLink = screen.getByRole("link", {
      name: /Check the \[order\] status/i,
    });
    expect(todayLink.getAttribute("href")).toBe("/training/customer-queries/2");
    expect(within(todayLink).getByText("Due today")).toBeDefined();

    // Locked item is NOT a link and says to finish the earlier level first
    expect(
      screen.queryByRole("link", { name: /De-escalate \[long\] queue anger/i }),
    ).toBeNull();
    const lockedCard = screen.getByRole("article", {
      name: /De-escalate long queue anger, locked/i,
    });
    expect(within(lockedCard).getByText("Due in 3 days")).toBeDefined();
    expect(within(lockedCard).getByText("Finish Level 2 first")).toBeDefined();

    // Done item shows score
    const doneLink = screen.getByRole("link", {
      name: /Solve a \[repeated\] issue/i,
    });
    expect(doneLink.getAttribute("href")).toBe("/training/problem-solving/1");
    expect(within(doneLink).getByText("Done")).toBeDefined();
    expect(within(doneLink).getByText("Score 92%")).toBeDefined();
  });

  it("renders friendly empty state when the employee has no team", () => {
    render(
      <AssignmentsScreen
        view={{ teamName: null, items: [] }}
        todayIso={TODAY}
      />,
    );

    expect(
      screen.getByRole("heading", { level: 2, name: /not on a \[team\] yet/i }),
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: /browse training/i }).getAttribute("href"),
    ).toBe("/training");
  });

  it("renders friendly empty state when the team has no assignments", () => {
    render(
      <AssignmentsScreen
        view={{ teamName: "Support Alpha", items: [] }}
        todayIso={TODAY}
      />,
    );

    expect(
      screen.getByRole("heading", { level: 2, name: /no \[assignments\] yet/i }),
    ).toBeDefined();
    expect(screen.getByText(/Nothing is assigned to Support Alpha/i)).toBeDefined();
    expect(
      screen.getByRole("link", { name: /browse training/i }).getAttribute("href"),
    ).toBe("/training");
  });
});
