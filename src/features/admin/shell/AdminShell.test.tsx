import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AdminShell } from "./AdminShell";
import { resolveAdminNav } from "./nav";

describe("admin shell navigation helpers", () => {
  it("maps admin routes to the active nav key", () => {
    expect(resolveAdminNav("/admin")).toBe("overview");
    expect(resolveAdminNav("/admin/users")).toBe("users");
    expect(resolveAdminNav("/admin/teams")).toBe("teams");
    expect(resolveAdminNav("/admin/scenarios")).toBe("scenarios");
    expect(resolveAdminNav("/admin/scenarios/sc-hc-1")).toBe("scenarios");
    expect(resolveAdminNav("/admin/categories")).toBe("categories");
    expect(resolveAdminNav("/admin/badges")).toBe("badges");
    expect(resolveAdminNav("/manager")).toBeNull();
  });
});

describe("AdminShell", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders admin nav links, manager links, practice app link, and desktop-only notice", () => {
    render(
      <AdminShell
        active="scenarios"
        viewer={{ name: "Aditya Rao", avatarKey: "buddy-1" }}
        logout={<button type="button">Log out</button>}
      >
        <main>Scenarios body</main>
      </AdminShell>,
    );

    expect(screen.getByText("Admin panel")).toBeDefined();
    expect(screen.getByText("Aditya Rao")).toBeDefined();
    expect(screen.getByRole("link", { name: "Skip to content" })).toBeDefined();

    const expectedLinks = [
      { name: "Overview", href: "/admin", current: null },
      { name: "Users", href: "/admin/users", current: null },
      { name: "Teams", href: "/admin/teams", current: null },
      { name: "Scenarios", href: "/admin/scenarios", current: "page" },
      { name: "Categories", href: "/admin/categories", current: null },
      { name: "Badges", href: "/admin/badges", current: null },
      { name: "Team dashboards", href: "/manager", current: null },
      { name: "Assignments", href: "/manager/assignments", current: null },
      { name: "Practice app", href: "/training", current: null },
      { name: "Go to the practice app", href: "/training", current: null },
    ];

    for (const item of expectedLinks) {
      const link = screen.getByRole("link", { name: new RegExp(`^${item.name}`) });
      expect(link.getAttribute("href")).toBe(item.href);
      expect(link.getAttribute("aria-current")).toBe(item.current);
    }

    expect(screen.getByText(/Open this on a/i)).toBeDefined();
  });
});
