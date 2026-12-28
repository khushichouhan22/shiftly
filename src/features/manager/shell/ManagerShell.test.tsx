import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ManagerShell } from "../ManagerShell";
import { managerHref, resolveManagerNav } from "./nav";

describe("manager shell navigation helpers", () => {
  it("appends ?team= when teamId is set", () => {
    expect(managerHref("/manager", "team-support-a")).toBe(
      "/manager?team=team-support-a",
    );
    expect(managerHref("/manager/assignments", "team support")).toBe(
      "/manager/assignments?team=team%20support",
    );
    expect(managerHref("/manager", null)).toBe("/manager");
  });

  it("maps member routes to dashboard and assignments routes to assignments", () => {
    expect(resolveManagerNav("/manager")).toBe("dashboard");
    expect(resolveManagerNav("/manager/members/u-1")).toBe("dashboard");
    expect(resolveManagerNav("/manager/assignments")).toBe("assignments");
    expect(resolveManagerNav("/manager/other")).toBeNull();
  });
});

describe("ManagerShell", () => {
  afterEach(() => {
    cleanup();
  });

  it("marks the active nav link with aria-current=page and keeps ?team= on sidebar links", () => {
    render(
      <ManagerShell
        active="assignments"
        teamId="team-support-b"
        viewer={{ name: "Meera Rao", avatarKey: "buddy-2", role: "admin" }}
        logout={<button type="button">Log out</button>}
      >
        <main>Assignments body</main>
      </ManagerShell>,
    );

    expect(screen.getByText("Admin view")).toBeDefined();
    expect(screen.getByText("Meera Rao")).toBeDefined();
    expect(screen.getByRole("link", { name: "Skip to content" })).toBeDefined();

    const dashboardLink = screen.getByRole("link", { name: "Dashboard" });
    const assignmentsLink = screen.getByRole("link", { name: "Assignments" });

    expect(dashboardLink.getAttribute("href")).toBe(
      "/manager?team=team-support-b",
    );
    expect(dashboardLink.getAttribute("aria-current")).toBeNull();

    expect(assignmentsLink.getAttribute("href")).toBe(
      "/manager/assignments?team=team-support-b",
    );
    expect(assignmentsLink.getAttribute("aria-current")).toBe("page");

    expect(
      screen.getByRole("link", { name: "Admin panel" }).getAttribute("href"),
    ).toBe("/admin");
    expect(
      screen.getByRole("link", { name: "Practice app" }).getAttribute("href"),
    ).toBe("/training");
    expect(
      screen
        .getByRole("link", { name: "Go to the practice app" })
        .getAttribute("href"),
    ).toBe("/training");
    expect(screen.getByText(/Open this on a/i)).toBeDefined();
  });

  it("renders dashboard active link without ?team= when teamId is null", () => {
    render(
      <ManagerShell
        active="dashboard"
        teamId={null}
        viewer={{ name: "Aarav Sharma", avatarKey: "buddy-1", role: "manager" }}
        logout={<button type="button">Log out</button>}
      >
        <main>Dashboard body</main>
      </ManagerShell>,
    );

    expect(screen.getByText("Manager panel")).toBeDefined();
    const dashboardLink = screen.getByRole("link", { name: "Dashboard" });
    const assignmentsLink = screen.getByRole("link", { name: "Assignments" });

    expect(dashboardLink.getAttribute("href")).toBe("/manager");
    expect(dashboardLink.getAttribute("aria-current")).toBe("page");
    expect(assignmentsLink.getAttribute("href")).toBe("/manager/assignments");
    expect(assignmentsLink.getAttribute("aria-current")).toBeNull();
    expect(screen.queryByRole("link", { name: "Admin panel" })).toBeNull();
  });
});
