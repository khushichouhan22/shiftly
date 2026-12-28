import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  AdminPeopleManagerOption,
  AdminPeopleTeamItem,
} from "./types";
import { TeamsScreen } from "./TeamsScreen";

const MANAGERS: readonly AdminPeopleManagerOption[] = [
  {
    id: "u-admin",
    name: "Aditya Rao",
    email: "admin@shiftly.demo",
    role: "ADMIN",
    avatarKey: "buddy-1",
  },
  {
    id: "u-mgr",
    name: "Aarav Sharma",
    email: "manager.a@shiftly.demo",
    role: "MANAGER",
    avatarKey: "buddy-2",
  },
];

const TEAMS: readonly AdminPeopleTeamItem[] = [
  {
    id: "team-a",
    name: "Support Team A",
    managerId: "u-mgr",
    managerName: "Aarav Sharma",
    managerEmail: "manager.a@shiftly.demo",
    managerRole: "MANAGER",
    managerAvatarKey: "buddy-2",
    memberCount: 6,
    assignmentCount: 3,
    createdAt: "2026-11-01T09:00:00.000Z",
  },
  {
    id: "team-onb",
    name: "Onboarding",
    managerId: null,
    managerName: null,
    managerEmail: null,
    managerRole: null,
    managerAvatarKey: null,
    memberCount: 1,
    assignmentCount: 1,
    createdAt: "2026-11-01T09:00:00.000Z",
  },
];

describe("TeamsScreen", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders team list with member counts, assignments, and managers", () => {
    render(
      <TeamsScreen
        teams={TEAMS}
        eligibleManagers={MANAGERS}
        onCreateTeam={vi.fn()}
        onUpdateTeam={vi.fn()}
        onDeleteTeam={vi.fn()}
      />,
    );

    expect(screen.getByText("Teams (2)")).toBeDefined();
    expect(screen.getByText("Support Team A")).toBeDefined();
    expect(screen.getByText("Aarav Sharma")).toBeDefined();
    expect(screen.getByText("Unassigned")).toBeDefined();
  });

  it("creates, renames, and assigns a manager using eligible MANAGER/ADMIN options", async () => {
    const onCreateTeam = vi.fn().mockResolvedValue({ ok: true, id: "team-c" });
    const onUpdateTeam = vi.fn().mockResolvedValue({ ok: true, id: "team-onb" });

    render(
      <TeamsScreen
        teams={TEAMS}
        eligibleManagers={MANAGERS}
        onCreateTeam={onCreateTeam}
        onUpdateTeam={onUpdateTeam}
        onDeleteTeam={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add team" }));
    const createDialog = screen.getByRole("dialog", { name: "Create team" });
    fireEvent.change(within(createDialog).getByLabelText("Team name"), {
      target: { value: "Night Shift" },
    });
    fireEvent.change(within(createDialog).getByLabelText("Team manager"), {
      target: { value: "u-admin" },
    });
    fireEvent.click(within(createDialog).getByRole("button", { name: "Create team" }));

    await waitFor(() => {
      expect(onCreateTeam).toHaveBeenCalledWith({
        name: "Night Shift",
        managerId: "u-admin",
      });
    });

    const onbRow = screen.getByText("Onboarding").closest("tr")!;
    fireEvent.click(within(onbRow).getByRole("button", { name: "Edit" }));
    const editDialog = screen.getByRole("dialog", { name: "Edit Onboarding" });
    fireEvent.change(within(editDialog).getByLabelText("Team name"), {
      target: { value: "New Hire Onboarding" },
    });
    fireEvent.change(within(editDialog).getByLabelText("Team manager"), {
      target: { value: "u-mgr" },
    });
    fireEvent.click(within(editDialog).getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(onUpdateTeam).toHaveBeenCalledWith({
        teamId: "team-onb",
        name: "New Hire Onboarding",
        managerId: "u-mgr",
      });
    });
  });

  it("shows assignment and member counts in the delete confirmation dialog", async () => {
    const onDeleteTeam = vi.fn().mockResolvedValue({ ok: true, id: "team-a" });

    render(
      <TeamsScreen
        teams={TEAMS}
        eligibleManagers={MANAGERS}
        onCreateTeam={vi.fn()}
        onUpdateTeam={vi.fn()}
        onDeleteTeam={onDeleteTeam}
      />,
    );

    const teamARow = screen.getByText("Support Team A").closest("tr")!;
    fireEvent.click(within(teamARow).getByRole("button", { name: "Delete" }));

    const confirmDialog = screen.getByRole("dialog", {
      name: "Delete Support Team A",
    });
    expect(confirmDialog.textContent).toContain("3 assignments");
    expect(confirmDialog.textContent).toContain("6 members");
    expect(confirmDialog.textContent).toContain("without a team");

    fireEvent.click(
      within(confirmDialog).getByRole("button", { name: "Delete team" }),
    );
    await waitFor(() => {
      expect(onDeleteTeam).toHaveBeenCalledWith({ teamId: "team-a" });
    });

    // Singular counts on Onboarding
    const onbRow = screen.getByText("Onboarding").closest("tr")!;
    fireEvent.click(within(onbRow).getByRole("button", { name: "Delete" }));
    const onbDialog = screen.getByRole("dialog", {
      name: "Delete Onboarding",
    });
    expect(onbDialog.textContent).toContain("1 assignment");
    expect(onbDialog.textContent).toContain("1 member");
  });
});
