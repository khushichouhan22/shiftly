import { z } from "zod";
import { Role } from "@/generated/prisma/client";

const nameSchema = z
  .string()
  .trim()
  .min(2, "Name must be between 2 and 60 characters")
  .max(60, "Name must be between 2 and 60 characters");

const teamNameSchema = z
  .string()
  .trim()
  .min(2, "Team name must be between 2 and 60 characters")
  .max(60, "Team name must be between 2 and 60 characters");

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Invalid email address");

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be 128 characters or fewer");

const roleSchema = z.enum([Role.EMPLOYEE, Role.MANAGER, Role.ADMIN]);

const optionalIdSchema = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null));

export const createUserSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  role: roleSchema,
  teamId: optionalIdSchema,
});

export type CreateUserInput = z.input<typeof createUserSchema>;

export const updateUserSchema = z.object({
  userId: z.string().trim().min(1, "User is required"),
  name: nameSchema,
  email: emailSchema,
  role: roleSchema,
  teamId: optionalIdSchema,
});

export type UpdateUserInput = z.input<typeof updateUserSchema>;

export const setUserPasswordSchema = z.object({
  userId: z.string().trim().min(1, "User is required"),
  password: passwordSchema,
});

export type SetUserPasswordInput = z.input<typeof setUserPasswordSchema>;

export const deleteUserSchema = z.object({
  userId: z.string().trim().min(1, "User is required"),
});

export type DeleteUserInput = z.input<typeof deleteUserSchema>;

export const createTeamSchema = z.object({
  name: teamNameSchema,
  managerId: optionalIdSchema,
});

export type CreateTeamInput = z.input<typeof createTeamSchema>;

export const updateTeamSchema = z.object({
  teamId: z.string().trim().min(1, "Team is required"),
  name: teamNameSchema,
  managerId: optionalIdSchema,
});

export type UpdateTeamInput = z.input<typeof updateTeamSchema>;

export const deleteTeamSchema = z.object({
  teamId: z.string().trim().min(1, "Team is required"),
});

export type DeleteTeamInput = z.input<typeof deleteTeamSchema>;
