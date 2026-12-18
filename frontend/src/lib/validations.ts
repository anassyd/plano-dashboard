import { z } from "zod";
import { t, type Key } from "@/lib/i18n";

/** Error text is looked up when validation runs, so it follows the current language. */
const msg = (key: Key) => ({ error: () => t(key) });

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, msg("v.pickDate"));

export const projectSchema = z
  .object({
    name: z.string().trim().min(3, msg("v.min3")).max(60, msg("v.tooLong")),
    description: z.string().trim().max(400, msg("v.tooLong")),
    color: z.string(),
    status: z.enum(["planning", "active", "on_hold", "completed"]),
    startDate: date,
    dueDate: date,
    memberIds: z.array(z.string()).min(1, msg("v.oneMember")),
  })
  .refine((v) => v.dueDate >= v.startDate, { ...msg("v.dueAfterStart"), path: ["dueDate"] });
export type ProjectForm = z.infer<typeof projectSchema>;

export const taskSchema = z.object({
  title: z.string().trim().min(3, msg("v.min3")).max(120, msg("v.tooLong")),
  description: z.string().trim().max(2000, msg("v.tooLong")),
  projectId: z.string().min(1, msg("v.chooseProject")),
  status: z.enum(["todo", "in_progress", "review", "done"]),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  assigneeId: z.string(),
  dueDate: z.string(),
});
export type TaskForm = z.infer<typeof taskSchema>;

const email = z.string().trim().toLowerCase().email(msg("v.email"));

export const memberSchema = z.object({
  name: z.string().trim().min(2, msg("v.name")),
  email,
  role: z.string().trim().min(2, msg("v.role")),
  color: z.string(),
});
export type MemberForm = z.infer<typeof memberSchema>;

export const loginSchema = z.object({
  email,
  password: z.string().min(1, msg("v.password")),
});
export type LoginForm = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  name: z.string().trim().min(2, msg("v.name")),
  email,
  role: z.string().trim().max(80, msg("v.tooLong")),
  password: z.string().min(8, msg("v.min8")),
});
export type RegisterForm = z.infer<typeof registerSchema>;

export const forgotSchema = z.object({ email });
export type ForgotForm = z.infer<typeof forgotSchema>;

export const resetSchema = z.object({ password: z.string().min(8, msg("v.min8")).max(100, msg("v.tooLong")) });
export type ResetForm = z.infer<typeof resetSchema>;
