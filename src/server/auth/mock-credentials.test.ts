import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it } from "vitest";
import { Role } from "@/generated/prisma/client";
import {
  createMockUser,
  resetMockPeopleStore,
  setMockUserPasswordHash,
} from "@/server/admin/mock/people";
import { verifyMockCredentials } from "./mock-credentials";

describe("verifyMockCredentials", () => {
  beforeEach(() => {
    resetMockPeopleStore();
  });

  it("verifies demo admin, manager, and employee accounts with demo1234", async () => {
    const admin = await verifyMockCredentials("  ADMIN@SHIFTLY.DEMO ", "demo1234");
    expect(admin?.role).toBe(Role.ADMIN);
    expect(admin?.id).toBe("user-admin");

    const manager = await verifyMockCredentials("manager.a@shiftly.demo", "demo1234");
    expect(manager?.role).toBe(Role.MANAGER);

    const emp = await verifyMockCredentials("aarohi@shiftly.demo", "demo1234");
    expect(emp?.role).toBe(Role.EMPLOYEE);

    expect(await verifyMockCredentials("admin@shiftly.demo", "wrongpass")).toBeNull();
  });

  it("verifies custom password hashes created or updated via admin people actions", async () => {
    const created = createMockUser({
      name: "New Hire",
      email: "newhire@shiftly.demo",
      role: Role.EMPLOYEE,
      passwordHash: bcrypt.hashSync("SecretPass1!", 4),
    });

    expect(await verifyMockCredentials("newhire@shiftly.demo", "demo1234")).toBeNull();
    expect((await verifyMockCredentials("newhire@shiftly.demo", "SecretPass1!"))?.id).toBe(
      created.id,
    );

    setMockUserPasswordHash(created.id, bcrypt.hashSync("UpdatedPass2!", 4));
    expect(await verifyMockCredentials("newhire@shiftly.demo", "SecretPass1!")).toBeNull();
    expect((await verifyMockCredentials("newhire@shiftly.demo", "UpdatedPass2!"))?.id).toBe(
      created.id,
    );
  });
});
