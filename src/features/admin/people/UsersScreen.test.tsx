import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  AdminPeopleTeamOption,
  AdminPeopleUserItem,
} from "./types";
import { UsersScreen } from "./UsersScreen";

const TEAMS: readonly AdminPeopleTeamOption[] = [
  { id: "team-a", name: "Support Team A" },
  { id: "team-b", name: "Support Team B" },
];

const USERS: readonly AdminPeopleUserItem[] = [
  {
    id: "u-admin",
    name: "Aditya Rao",
    email: "admin@shiftly.demo",
    role: "ADMIN",
    avatarKey: "buddy-1",
    teamId: null,
    teamName: null,
    xp: 1200,
    level: 4,
    currentStreak: 5,
    createdAt: "2026-11-01T09:00:00.000Z",
    isSelf: true,
    isLastAdmin: true,
    managedTeamNames: [],
  },
  {
    id: "u-mgr",
    name: "Aarav Sharma",
    email: "manager.a@shiftly.demo",
    role: "MANAGER",
    avatarKey: "buddy-2",
    teamId: "team-a",
    teamName: "Support Team A",
    xp: 1800,
    level: 5,
    currentStreak: 8,
    createdAt: "2026-11-01T09:00:00.000Z",
    isSelf: false,
    isLastAdmin: false,
    managedTeamNames: ["Support Team A"],
  },
  {
    id: "u-emp",
    name: "Priya Nair",
    email: "priya.nair@shiftly.demo",
    role: "EMPLOYEE",
    avatarKey: "buddy-3",
    teamId: "team-b",
    teamName: "Support Team B",
    xp: 640,
    level: 3,
    currentStreak: 2,
    createdAt: "2026-11-01T09:00:00.000Z",
    isSelf: false,
    isLastAdmin: false,
    managedTeamNames: [],
  },
];

describe("UsersScreen", () => {
  afterEach(() => {
    cleanup();
  });

  it("filters users by search, role, and team", () => {
    render(
      <UsersScreen
        users={USERS}
        teams={TEAMS}
        onCreateUser={vi.fn()}
        onUpdateUser={vi.fn()}
        onSetUserPassword={vi.fn()}
        onDeleteUser={vi.fn()}
      />,
    );

    expect(screen.getByText("Users (3)")).toBeDefined();

    fireEvent.change(screen.getByLabelText("Filter by role"), {
      target: { value: "MANAGER" },
    });
    expect(screen.getByText("Users (1)")).toBeDefined();
    expect(screen.getByText("Aarav Sharma")).toBeDefined();
    expect(screen.queryByText("Priya Nair")).toBeNull();

    fireEvent.change(screen.getByLabelText("Filter by role"), {
      target: { value: "ALL" },
    });
    fireEvent.change(screen.getByLabelText("Filter by team"), {
      target: { value: "UNASSIGNED" },
    });
    expect(screen.getByText("Users (1)")).toBeDefined();
    expect(screen.getByText("Aditya Rao")).toBeDefined();

    fireEvent.change(screen.getByLabelText("Filter by team"), {
      target: { value: "ALL" },
    });
    fireEvent.change(screen.getByPlaceholderText("Search name or email"), {
      target: { value: "priya.nair" },
    });
    expect(screen.getByText("Users (1)")).toBeDefined();
    expect(screen.getByText("Priya Nair")).toBeDefined();
  });

  it("creates a user and surfaces server validation fieldErrors", async () => {
    const onCreateUser = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        error: "Email is already in use",
        fieldErrors: { email: "Email is already in use" },
      })
      .mockResolvedValueOnce({ ok: true, id: "u-new" });

    render(
      <UsersScreen
        users={USERS}
        teams={TEAMS}
        onCreateUser={onCreateUser}
        onUpdateUser={vi.fn()}
        onSetUserPassword={vi.fn()}
        onDeleteUser={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add user" }));
    const dialog = screen.getByRole("dialog", { name: "Create user" });

    fireEvent.change(within(dialog).getByLabelText("Full name"), {
      target: { value: "Riya Sen" },
    });
    fireEvent.change(within(dialog).getByLabelText("Email address"), {
      target: { value: "priya.nair@shiftly.demo" },
    });
    fireEvent.change(within(dialog).getByLabelText("Temporary password"), {
      target: { value: "TempPass123!" },
    });
    fireEvent.change(within(dialog).getByLabelText("Role"), {
      target: { value: "MANAGER" },
    });
    fireEvent.change(within(dialog).getByLabelText("Team"), {
      target: { value: "team-a" },
    });

    fireEvent.click(within(dialog).getByRole("button", { name: "Create user" }));

    await waitFor(() => {
      expect(within(dialog).getAllByText("Email is already in use").length).toBeGreaterThan(0);
    });

    fireEvent.change(within(dialog).getByLabelText("Email address"), {
      target: { value: "riya.sen@shiftly.demo" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create user" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(onCreateUser).toHaveBeenLastCalledWith({
      name: "Riya Sen",
      email: "riya.sen@shiftly.demo",
      password: "TempPass123!",
      role: "MANAGER",
      teamId: "team-a",
    });
    expect(screen.getByRole("status").textContent).toContain("Created Riya Sen.");
  });

  it("edits a user, sets password, disables self-delete, and confirms delete with reassignment notice", async () => {
    const onUpdateUser = vi.fn().mockResolvedValue({ ok: true, id: "u-mgr" });
    const onSetUserPassword = vi.fn().mockResolvedValue({ ok: true, id: "u-emp" });
    const onDeleteUser = vi.fn().mockResolvedValue({ ok: true, id: "u-mgr" });

    render(
      <UsersScreen
        users={USERS}
        teams={TEAMS}
        onCreateUser={vi.fn()}
        onUpdateUser={onUpdateUser}
        onSetUserPassword={onSetUserPassword}
        onDeleteUser={onDeleteUser}
      />,
    );

    // Self row has disabled Delete button
    const adminRow = screen.getByText("Aditya Rao").closest("tr")!;
    expect(
      (within(adminRow).getByRole("button", { name: "Delete" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    // Edit manager and warn when switching to EMPLOYEE
    const mgrRow = screen.getByText("Aarav Sharma").closest("tr")!;
    fireEvent.click(within(mgrRow).getByRole("button", { name: "Edit" }));
    const editDialog = screen.getByRole("dialog", { name: "Edit Aarav Sharma" });
    fireEvent.change(within(editDialog).getByLabelText("Role"), {
      target: { value: "EMPLOYEE" },
    });
    expect(editDialog.textContent).toContain(
      "Demoting to Employee will remove Aarav Sharma as manager of Support Team A.",
    );
    fireEvent.click(within(editDialog).getByRole("button", { name: "Save changes" }));
    await waitFor(() => {
      expect(onUpdateUser).toHaveBeenCalledWith({
        userId: "u-mgr",
        name: "Aarav Sharma",
        email: "manager.a@shiftly.demo",
        role: "EMPLOYEE",
        teamId: "team-a",
      });
    });

    // Set password
    const empRow = screen.getByText("Priya Nair").closest("tr")!;
    fireEvent.click(within(empRow).getByRole("button", { name: "Set password" }));
    const pwDialog = screen.getByRole("dialog", { name: "Set new password" });
    fireEvent.change(within(pwDialog).getByLabelText("New password"), {
      target: { value: "NewSecurePass99" },
    });
    fireEvent.click(within(pwDialog).getByRole("button", { name: "Save password" }));
    await waitFor(() => {
      expect(onSetUserPassword).toHaveBeenCalledWith({
        userId: "u-emp",
        password: "NewSecurePass99",
      });
    });

    // Delete manager via AdminConfirmDialog
    fireEvent.click(within(mgrRow).getByRole("button", { name: "Delete" }));
    const delDialog = screen.getByRole("dialog", { name: "Delete Aarav Sharma" });
    expect(delDialog.textContent).toContain("reassigned to your account");
    expect(delDialog.textContent).toContain("Support Team A");
    fireEvent.click(within(delDialog).getByRole("button", { name: "Delete user" }));
    await waitFor(() => {
      expect(onDeleteUser).toHaveBeenCalledWith({ userId: "u-mgr" });
    });
  });
});
