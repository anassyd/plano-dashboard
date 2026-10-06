import { z } from "zod";
import { memberSchema, profileSchema, projectSchema } from "@/lib/validations";

// Request bodies. Reuses the form schemas where the shapes match, so browser and server agree.
// Messages are i18n keys.

const status = z.enum(["todo", "in_progress", "review", "done"]);
const priority = z.enum(["low", "medium", "high", "urgent"]);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "v.date");

export const loginBody = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().max(200) });
export const forgotBody = z.object({ email: z.string().trim().toLowerCase().email("v.email"), locale: z.enum(["en", "ar"]).default("en") });
export const resetBody = z.object({ token: z.string().min(10).max(200), password: z.string().min(6, "v.min6").max(100, "v.tooLong") });
export const changePasswordBody = z.object({ current: z.string().min(1, "v.currentPassword"), next: z.string().min(6, "v.min6").max(100, "v.tooLong") });
export const adminPasswordBody = z.object({ password: z.string().min(6, "v.min6").max(100, "v.tooLong") });

export const projectBody = projectSchema;

export const memberCreateBody = memberSchema;
export const memberPatchBody = profileSchema.partial().extend({ access: z.enum(["admin", "employee"]).optional(), locale: z.enum(["en", "ar"]).optional() });

const subtask = z.object({ id: z.string().min(1).max(60), title: z.string().trim().min(1).max(200, "v.tooLong"), done: z.boolean() });

export const taskBody = z.object({
  title: z.string().trim().min(3, "v.min3").max(120, "v.tooLong"),
  description: z.string().trim().max(2000, "v.tooLong"),
  projectId: z.string().min(1, "v.project"),
  status,
  priority,
  assigneeId: z.string().min(1).nullable(),
  dueDate: date.nullable(),
  subtasks: z.array(subtask).max(100).default([]),
  labelIds: z.array(z.string()).max(20).default([]),
  blockedByIds: z.array(z.string()).max(50).default([]),
  recurrence: z.enum(["none", "daily", "weekly", "monthly"]).default("none"),
});
// Patches: every field optional and no defaults, so a patch only changes what it sends.
export const taskPatchBody = taskBody.extend({
  subtasks: z.array(subtask).max(100),
  labelIds: z.array(z.string()).max(20),
  blockedByIds: z.array(z.string()).max(50),
  recurrence: z.enum(["none", "daily", "weekly", "monthly"]),
}).partial();
export type TaskBody = z.infer<typeof taskBody>;

export const moveBody = z.object({ status, beforeId: z.string().nullable() });
export const bulkBody = z.object({ ids: z.array(z.string()).min(1).max(500), patch: z.object({ status }) });

export const commentBody = z.object({
  body: z.string().trim().min(1, "v.comment").max(5000, "v.tooLong"),
  mentions: z.array(z.string()).max(20).default([]),
});

export const labelBody = z.object({
  name: z.string().trim().min(1, "v.name").max(30, "v.tooLong"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "err.badRequest"),
});

export const markReadBody = z.object({ ids: z.array(z.string()).max(200).optional() });
