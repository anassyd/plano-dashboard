import { z } from "zod";

// Messages are i18n keys; FormField translates them when it shows the error.

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "v.date");

export const projectSchema = z
  .object({
    name: z.string().trim().min(3, "v.min3").max(60, "v.tooLong"),
    description: z.string().trim().max(400, "v.tooLong"),
    color: z.string(),
    status: z.enum(["planning", "active", "on_hold", "completed"]),
    startDate: date,
    dueDate: date,
    memberIds: z.array(z.string()).min(1, "v.members"),
  })
  .refine((v) => v.dueDate >= v.startDate, { message: "v.dueAfterStart", path: ["dueDate"] });
export type ProjectForm = z.infer<typeof projectSchema>;

export const taskSchema = z.object({
  title: z.string().trim().min(3, "v.min3").max(120, "v.tooLong"),
  description: z.string().trim().max(2000, "v.tooLong"),
  projectId: z.string().min(1, "v.project"),
  status: z.enum(["todo", "in_progress", "review", "done"]),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  assigneeId: z.string(),
  dueDate: z.string(),
  labelIds: z.array(z.string()),
  blockedByIds: z.array(z.string()),
  recurrence: z.enum(["none", "daily", "weekly", "monthly"]),
});
export type TaskForm = z.infer<typeof taskSchema>;

const email = z.string().trim().toLowerCase().email("v.email");

export const profileSchema = z.object({
  name: z.string().trim().min(2, "v.name"),
  email,
  role: z.string().trim().min(2, "v.role"),
  color: z.string(),
});
export type ProfileForm = z.infer<typeof profileSchema>;

const password = z.string().min(6, "v.min6").max(100, "v.tooLong");

export const memberSchema = profileSchema.extend({ access: z.enum(["admin", "employee"]), password });
export type MemberForm = z.infer<typeof memberSchema>;

export const signInSchema = z.object({ email, password: z.string().min(1, "v.password") });
export type SignInForm = z.infer<typeof signInSchema>;

export const passwordSchema = z
  .object({ current: z.string().min(1, "v.currentPassword"), next: password, confirm: z.string() })
  .refine((v) => v.next === v.confirm, { message: "v.passwordMatch", path: ["confirm"] });
export type PasswordForm = z.infer<typeof passwordSchema>;
