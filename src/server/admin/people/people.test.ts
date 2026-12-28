import bcrypt from "bcryptjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Role } from "@/generated/prisma/client";
import type { Viewer } from "@/server/auth/session";
import {
  getMockUserPasswordHash,
  listMockAssignments,
  resetMockPeopleStore,
} from "@/server/admin/mock/people";

const { mockRequireAdmin, mockRevalidatePath, mockTx, mockDb } = vi.hoisted(() => {
  const tx = {
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
    },
    team: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
    },
    assignment: {
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
  };

  const db = {
    user: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    team: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)),
  };

  return {
    mockRequireAdmin: vi.fn<() => Promise<Viewer>>(),
    mockRevalidatePath: vi.fn(),
    mockTx: tx,
    mockDb: db,
  };
});

vi.mock("server-only", () => ({}));

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock("@/server/admin/guard", () => ({
  requireAdmin: () => mockRequireAdmin(),
}));

vi.mock("@/server/db", () => ({
  db: mockDb,
}));

import {
  createTeamAction,
  createUserAction,
  deleteTeamAction,
  deleteUserAction,
  loadAdminTeams,
  loadAdminUsers,
  setUserPasswordAction,
  updateTeamAction,
  updateUserAction,
} from "./index";

const adminViewer: Viewer = {
  id: "user-admin",
  name: "Aditya Rao",
  role: Role.ADMIN,
  teamId: null,
  avatarKey: "buddy-1",
};

describe("admin people loaders and actions", () => {
  const prevDataSource = process.env.DATA_SOURCE;

  beforeEach(() => {
    vi.clearAllMocks();
    resetMockPeopleStore();
    process.env.DATA_SOURCE = "mock";
    mockRequireAdmin.mockResolvedValue(adminViewer);
  });

  afterEach(() => {
    process.env.DATA_SOURCE = prevDataSource;
  });

  it("propagates requireAdmin redirects outside try/catch", async () => {
    mockRequireAdmin.mockRejectedValueOnce(new Error("NEXT_REDIRECT:/login"));
    await expect(loadAdminUsers()).rejects.toThrow("NEXT_REDIRECT:/login");

    mockRequireAdmin.mockRejectedValueOnce(new Error("NEXT_REDIRECT:/"));
    await expect(
      deleteUserAction({ userId: "u-priya" }),
    ).rejects.toThrow("NEXT_REDIRECT:/");
  });

  describe("mock mode", () => {
    it("loads users and teams with counts, self/lastAdmin flags, and eligible managers", async () => {
      const usersData = await loadAdminUsers();
      expect(usersData.currentAdminId).toBe("user-admin");
      const self = usersData.users.find((u) => u.id === "user-admin");
      expect(self?.isSelf).toBe(true);
      expect(self?.isLastAdmin).toBe(true);

      const teamsData = await loadAdminTeams();
      const teamA = teamsData.teams.find((t) => t.id === "team-support-team-a");
      expect(teamA?.managerName).toBe("Aarav Sharma");
      expect(teamA?.memberCount).toBe(6);
      expect(teamA?.assignmentCount).toBe(3);
      expect(
        teamsData.eligibleManagers.every(
          (m) => m.role === Role.MANAGER || m.role === Role.ADMIN,
        ),
      ).toBe(true);
    });

    it("creates a user with normalized unique email and bcrypt password hash", async () => {
      const dup = await createUserAction({
        name: "Dup User",
        email: "  ADMIN@SHIFTLY.DEMO ",
        password: "password123",
        role: Role.EMPLOYEE,
        teamId: "team-support-team-a",
      });
      expect(dup.ok).toBe(false);
      if (!dup.ok) {
        expect(dup.fieldErrors?.email).toBeDefined();
      }

      const created = await createUserAction({
        name: "  Riya Sen  ",
        email: "  RIYA.SEN@SHIFTLY.DEMO ",
        password: "TempPassword1!",
        role: Role.MANAGER,
        teamId: "team-support-team-a",
      });
      expect(created.ok).toBe(true);
      if (created.ok && created.id) {
        const hash = getMockUserPasswordHash(created.id);
        expect(hash).toBeTruthy();
        expect(await bcrypt.compare("TempPassword1!", hash!)).toBe(true);
      }

      const usersData = await loadAdminUsers();
      const riya = usersData.users.find((u) => u.email === "riya.sen@shiftly.demo");
      expect(riya?.name).toBe("Riya Sen");
      expect(riya?.role).toBe(Role.MANAGER);
      expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/users");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/manager");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/leaderboard");
    });

    it("enforces self-demotion, last-admin, and clears Team.managerId when demoting a manager", async () => {
      const selfDemote = await updateUserAction({
        userId: "user-admin",
        name: "Aditya Rao",
        email: "admin@shiftly.demo",
        role: Role.MANAGER,
        teamId: null,
      });
      expect(selfDemote.ok).toBe(false);
      expect(selfDemote).toMatchObject({
        ok: false,
        fieldErrors: { role: expect.any(String) },
      });

      // Another admin cannot demote the last remaining admin either
      mockRequireAdmin.mockResolvedValueOnce({
        ...adminViewer,
        id: "user-other-admin",
      });
      const lastAdminDemote = await updateUserAction({
        userId: "user-admin",
        name: "Aditya Rao",
        email: "admin@shiftly.demo",
        role: Role.EMPLOYEE,
        teamId: null,
      });
      expect(lastAdminDemote.ok).toBe(false);

      // Demoting Support Team A's manager to EMPLOYEE clears Team.managerId
      const demoteMgr = await updateUserAction({
        userId: "user-mgr-support-a",
        name: "Aarav Sharma",
        email: "manager.a@shiftly.demo",
        role: Role.EMPLOYEE,
        teamId: "team-support-team-a",
      });
      expect(demoteMgr.ok).toBe(true);

      const teamsData = await loadAdminTeams();
      const teamA = teamsData.teams.find((t) => t.id === "team-support-team-a");
      expect(teamA?.managerId).toBeNull();
    });

    it("updates user password hash via setUserPasswordAction", async () => {
      const res = await setUserPasswordAction({
        userId: "u-priya",
        password: "NewSecretPassword9",
      });
      expect(res).toEqual({ ok: true, id: "u-priya" });
      const hash = getMockUserPasswordHash("u-priya");
      expect(hash).toBeTruthy();
      expect(await bcrypt.compare("NewSecretPassword9", hash!)).toBe(true);
    });

    it("enforces self-delete, last-admin, and reassigns assignments + clears managerId on deleteUserAction", async () => {
      const selfDel = await deleteUserAction({ userId: "user-admin" });
      expect(selfDel).toEqual({
        ok: false,
        error: "You cannot delete your own account",
      });

      mockRequireAdmin.mockResolvedValueOnce({
        ...adminViewer,
        id: "user-other-admin",
      });
      const lastAdminDel = await deleteUserAction({ userId: "user-admin" });
      expect(lastAdminDel).toEqual({
        ok: false,
        error: "Cannot delete the last remaining admin",
      });

      const delMgr = await deleteUserAction({ userId: "user-mgr-support-a" });
      expect(delMgr).toEqual({ ok: true, id: "user-mgr-support-a" });

      const teamsData = await loadAdminTeams();
      const teamA = teamsData.teams.find((t) => t.id === "team-support-team-a");
      expect(teamA?.managerId).toBeNull();

      const assignments = listMockAssignments().filter((a) => a.teamId === "team-support-team-a");
      expect(assignments.length).toBe(3);
      expect(assignments.every((a) => a.assignedById === "user-admin")).toBe(true);
    });

    it("validates manager role on create/update team and deletes team with members/assignments cleanup", async () => {
      const badMgr = await createTeamAction({
        name: "Night Shift",
        managerId: "u-priya", // EMPLOYEE
      });
      expect(badMgr.ok).toBe(false);
      if (!badMgr.ok) {
        expect(badMgr.fieldErrors?.managerId).toBeDefined();
      }

      const createdTeam = await createTeamAction({
        name: "Night Shift",
        managerId: "user-admin", // ADMIN allowed
      });
      expect(createdTeam.ok).toBe(true);
      if (!createdTeam.ok || !createdTeam.id) return;

      const badUpdate = await updateTeamAction({
        teamId: createdTeam.id,
        name: "Night Shift Ops",
        managerId: "u-priya",
      });
      expect(badUpdate.ok).toBe(false);

      const goodUpdate = await updateTeamAction({
        teamId: createdTeam.id,
        name: "Night Shift Ops",
        managerId: "user-mgr-support-a",
      });
      expect(goodUpdate.ok).toBe(true);

      // Delete Support Team A and verify members become unassigned and assignments deleted
      const delTeam = await deleteTeamAction({ teamId: "team-support-team-a" });
      expect(delTeam).toEqual({ ok: true, id: "team-support-team-a" });

      const usersData = await loadAdminUsers();
      const priya = usersData.users.find((u) => u.id === "u-priya");
      expect(priya?.teamId).toBeNull();
      expect(
        listMockAssignments().some((a) => a.teamId === "team-support-team-a"),
      ).toBe(false);
    });
  });

  describe("real mode with mocked @/server/db", () => {
    beforeEach(() => {
      process.env.DATA_SOURCE = "real";
    });

    it("loads users and teams with Prisma counts and flags", async () => {
      mockDb.user.findMany.mockResolvedValueOnce([
        {
          id: "user-admin",
          name: "Aditya Rao",
          email: "admin@shiftly.demo",
          role: Role.ADMIN,
          avatarKey: "buddy-1",
          teamId: null,
          xp: 1200,
          level: 4,
          currentStreak: 5,
          createdAt: new Date("2026-11-01T09:00:00.000Z"),
          team: null,
          managedTeams: [],
        },
      ]);
      mockDb.team.findMany.mockResolvedValueOnce([
        { id: "team-a", name: "Support Team A" },
      ]);

      const usersData = await loadAdminUsers();
      expect(usersData.users[0]).toMatchObject({
        id: "user-admin",
        isSelf: true,
        isLastAdmin: true,
      });

      mockDb.team.findMany.mockResolvedValueOnce([
        {
          id: "team-a",
          name: "Support Team A",
          managerId: "user-mgr",
          createdAt: new Date("2026-11-01T09:00:00.000Z"),
          manager: {
            id: "user-mgr",
            name: "Aarav",
            email: "a@shiftly.demo",
            role: Role.MANAGER,
            avatarKey: "buddy-2",
          },
          _count: { members: 4, assignments: 2 },
        },
      ]);
      mockDb.user.findMany.mockResolvedValueOnce([
        {
          id: "user-mgr",
          name: "Aarav",
          email: "a@shiftly.demo",
          role: Role.MANAGER,
          avatarKey: "buddy-2",
        },
      ]);

      const teamsData = await loadAdminTeams();
      expect(teamsData.teams[0]).toMatchObject({
        id: "team-a",
        memberCount: 4,
        assignmentCount: 2,
        managerName: "Aarav",
      });
    });

    it("hashes password and normalizes email in createUserAction", async () => {
      mockDb.team.findUnique.mockResolvedValueOnce({ id: "team-a" });
      mockDb.user.findFirst.mockResolvedValueOnce(null);
      mockDb.user.create.mockResolvedValueOnce({ id: "user-new" });

      const res = await createUserAction({
        name: "  Maya Rao  ",
        email: "  MAYA@Shiftly.Demo ",
        password: "Password123!",
        role: Role.EMPLOYEE,
        teamId: "team-a",
      });

      expect(res).toEqual({ ok: true, id: "user-new" });
      const createArg = mockDb.user.create.mock.calls[0]?.[0];
      expect(createArg.data.email).toBe("maya@shiftly.demo");
      expect(createArg.data.name).toBe("Maya Rao");
      expect(
        await bcrypt.compare("Password123!", createArg.data.passwordHash),
      ).toBe(true);
      expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/users");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/register");
    });

    it("enforces last-admin guard and clears Team.managerId on demotion inside $transaction", async () => {
      // Attempt to demote last admin
      mockTx.user.findUnique.mockResolvedValueOnce({
        id: "user-other-admin",
        role: Role.ADMIN,
      });
      mockTx.user.count.mockResolvedValueOnce(1);

      const blocked = await updateUserAction({
        userId: "user-other-admin",
        name: "Other",
        email: "other@shiftly.demo",
        role: Role.EMPLOYEE,
        teamId: null,
      });
      expect(blocked.ok).toBe(false);
      expect(mockTx.user.update).not.toHaveBeenCalled();

      // Demoting a manager to EMPLOYEE clears Team.managerId before updating user
      mockTx.user.findUnique.mockResolvedValueOnce({
        id: "user-mgr",
        role: Role.MANAGER,
      });
      mockTx.user.findFirst.mockResolvedValueOnce(null);
      mockTx.user.update.mockResolvedValueOnce({ id: "user-mgr" });

      const demoted = await updateUserAction({
        userId: "user-mgr",
        name: "Aarav",
        email: "aarav@shiftly.demo",
        role: Role.EMPLOYEE,
        teamId: null,
      });
      expect(demoted).toEqual({ ok: true, id: "user-mgr" });
      expect(mockTx.team.updateMany).toHaveBeenCalledWith({
        where: { managerId: "user-mgr" },
        data: { managerId: null },
      });
    });

    it("reassigns Assignment.assignedById to acting admin and clears Team.managerId in same transaction on deleteUserAction", async () => {
      mockTx.user.findUnique.mockResolvedValueOnce({
        id: "user-mgr",
        role: Role.MANAGER,
      });
      mockTx.user.delete.mockResolvedValueOnce({ id: "user-mgr" });

      const res = await deleteUserAction({ userId: "user-mgr" });
      expect(res).toEqual({ ok: true, id: "user-mgr" });

      expect(mockTx.assignment.updateMany).toHaveBeenCalledWith({
        where: { assignedById: "user-mgr" },
        data: { assignedById: "user-admin" },
      });
      expect(mockTx.team.updateMany).toHaveBeenCalledWith({
        where: { managerId: "user-mgr" },
        data: { managerId: null },
      });
      expect(mockTx.user.delete).toHaveBeenCalledWith({
        where: { id: "user-mgr" },
      });

      const reassignOrder =
        mockTx.assignment.updateMany.mock.invocationCallOrder[0]!;
      const deleteOrder = mockTx.user.delete.mock.invocationCallOrder[0]!;
      expect(reassignOrder).toBeLessThan(deleteOrder);
    });

    it("enforces MANAGER/ADMIN role for team managers and cleans up members & assignments in $transaction on deleteTeamAction", async () => {
      mockDb.team.findFirst.mockResolvedValueOnce(null);
      mockDb.user.findUnique.mockResolvedValueOnce({
        id: "u-emp",
        role: Role.EMPLOYEE,
      });

      const invalidMgr = await createTeamAction({
        name: "Team X",
        managerId: "u-emp",
      });
      expect(invalidMgr.ok).toBe(false);
      expect(mockDb.team.create).not.toHaveBeenCalled();

      mockTx.team.findUnique.mockResolvedValueOnce({ id: "team-a" });
      const deleted = await deleteTeamAction({ teamId: "team-a" });
      expect(deleted).toEqual({ ok: true, id: "team-a" });
      expect(mockTx.user.updateMany).toHaveBeenCalledWith({
        where: { teamId: "team-a" },
        data: { teamId: null },
      });
      expect(mockTx.assignment.deleteMany).toHaveBeenCalledWith({
        where: { teamId: "team-a" },
      });
      expect(mockTx.team.delete).toHaveBeenCalledWith({
        where: { id: "team-a" },
      });
    });

    it("hides raw database errors in real mode", async () => {
      const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      mockDb.team.findUnique.mockRejectedValueOnce(
        new Error("FATAL: postgres://secret"),
      );

      const res = await createUserAction({
        name: "Test User",
        email: "test@shiftly.demo",
        password: "Password123!",
        role: Role.EMPLOYEE,
        teamId: "team-a",
      });
      expect(res).toEqual({ ok: false, error: "Failed to create user" });
      errSpy.mockRestore();
    });
  });
});
