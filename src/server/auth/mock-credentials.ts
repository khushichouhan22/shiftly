import bcrypt from "bcryptjs";
import { Role } from "@/generated/prisma/client";
import {
  getMockUserPasswordHash,
  listMockUsers,
} from "@/server/admin/mock/people";

export interface MockVerifiedUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: Role;
  readonly teamId: string | null;
  readonly avatarKey: string;
}

const DEFAULT_DEMO_PASSWORD = "demo1234";

/**
 * Verifies login credentials against the in-memory mock user store when
 * `DATA_SOURCE !== "real"`.
 */
export async function verifyMockCredentials(
  email: string,
  password: string,
): Promise<MockVerifiedUser | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const user = listMockUsers().find(
    (u) => u.email.toLowerCase() === normalizedEmail,
  );

  if (user) {
    const customHash = getMockUserPasswordHash(user.id);
    const matched = customHash
      ? await bcrypt.compare(password, customHash)
      : password === DEFAULT_DEMO_PASSWORD;
    if (!matched) {
      return null;
    }
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      teamId: user.teamId,
      avatarKey: user.avatarKey,
    };
  }

  // Matches the documented demo employee on /login when using sample data.
  if (
    normalizedEmail === "aarohi@shiftly.demo" &&
    password === DEFAULT_DEMO_PASSWORD
  ) {
    return {
      id: "u-me",
      name: "Aarohi Joshi",
      email: "aarohi@shiftly.demo",
      role: Role.EMPLOYEE,
      teamId: "team-support-a",
      avatarKey: "buddy-1",
    };
  }

  return null;
}
