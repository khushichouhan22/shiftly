import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig as edgeConfig } from "./auth.config";
import { verifyCredentials } from "./core";
import { verifyMockCredentials } from "./mock-credentials";
import { loginSchema } from "./validation";

export const authConfig: NextAuthConfig = {
  ...edgeConfig,
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        if (process.env.DATA_SOURCE !== "real") {
          // Sample accounts have public passwords: never accept them on the live site.
          if (process.env.VERCEL_ENV === "production") return null;
          return verifyMockCredentials(parsed.data.email, parsed.data.password);
        }

        const { db } = await import("@/server/db");
        const user = await verifyCredentials(db, parsed.data.email, parsed.data.password);
        if (!user) {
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
      },
    }),
  ],
};
