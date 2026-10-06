"use client";

import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, type MemberInput, type ProjectInput, type TaskInput } from "@/lib/api";
import type { Access, Task, TaskStatus } from "@/lib/types";
import { t } from "@/lib/i18n";

export const keys = {
  me: ["me"] as const,
  demo: ["demo"] as const,
  members: ["members"] as const,
  projects: ["projects"] as const,
  project: (id: string) => ["projects", id] as const,
  tasks: ["tasks"] as const,
  activity: ["activity"] as const,
  labels: ["labels"] as const,
  comments: (taskId: string) => ["comments", taskId] as const,
  attachments: (taskId: string) => ["attachments", taskId] as const,
  taskActivity: (taskId: string) => ["taskActivity", taskId] as const,
  notifications: ["notifications"] as const,
};

export const useMembers = () => useQuery({ queryKey: keys.members, queryFn: api.members });
export const useProjects = () => useQuery({ queryKey: keys.projects, queryFn: api.projects });
export const useProject = (id: string) => useQuery({ queryKey: keys.project(id), queryFn: () => api.project(id) });
export const useTasks = () => useQuery({ queryKey: keys.tasks, queryFn: api.tasks });
export const useActivity = () => useQuery({ queryKey: keys.activity, queryFn: api.activity });
export const useLabels = () => useQuery({ queryKey: keys.labels, queryFn: api.labels, staleTime: 5 * 60_000 });
export const useComments = (taskId: string) => useQuery({ queryKey: keys.comments(taskId), queryFn: () => api.comments(taskId) });
export const useAttachments = (taskId: string) => useQuery({ queryKey: keys.attachments(taskId), queryFn: () => api.attachments(taskId) });
export const useTaskActivity = (taskId: string) => useQuery({ queryKey: keys.taskActivity(taskId), queryFn: () => api.taskActivity(taskId) });
/** Polled so new assignments and mentions show up without a reload. */
export const useNotifications = () => useQuery({ queryKey: keys.notifications, queryFn: api.notifications, refetchInterval: 30_000 });

/** The signed-in member (from the session cookie) and whether they are an admin. */
export function useMe() {
  const { data, isLoading } = useQuery({ queryKey: keys.me, queryFn: api.me, staleTime: 5 * 60_000 });
  const me = data ?? null;
  return { me, userId: me?.id ?? null, isAdmin: me?.access === "admin", isLoading };
}

/** Demo accounts for the sign-in screen (empty when demo mode is off). */
export const useDemo = () => useQuery({ queryKey: keys.demo, queryFn: api.demo, staleTime: Infinity });

function useInvalidate() {
  const qc = useQueryClient();
  // Prefix match: "comments" refreshes every task's comments.
  return (...groups: (keyof typeof keys)[]) =>
    Promise.all(groups.map((g) => qc.invalidateQueries({ queryKey: [g] })));
}

const onError = (e: unknown) => toast.error(e instanceof Error ? e.message : t("err.generic"));

/**
 * Awaits a mutation started from a form or button. The hook has already shown an error toast,
 * so a failure is returned instead of thrown (a thrown error here is an unhandled rejection).
 */
export async function attempt<T>(promise: Promise<T>): Promise<{ ok: true; data: T } | { ok: false }> {
  try {
    return { ok: true, data: await promise };
  } catch {
    return { ok: false };
  }
}

/* ---------- session ---------- */
export function useSignIn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.signIn,
    // Projects and tasks are filtered per user, so drop everything cached for the previous one.
    onSuccess: (m) => { toast.success(t("toast.welcome", { name: m.name.split(" ")[0] })); return qc.resetQueries(); },
    onError,
  });
}
export function useSignOut() {
  const qc = useQueryClient();
  return useCallback(async () => {
    await api.signOut().catch(() => {});
    // Update "me" in place (clear() would detach the app shell's observer, leaving it signed in on screen),
    // then drop everything cached for the previous member.
    qc.setQueryData(keys.me, null);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== keys.me[0] });
  }, [qc]);
}
export function useForgotPassword() {
  return useMutation({ mutationFn: api.forgotPassword, onError });
}
export function useResetForgottenPassword() {
  return useMutation({ mutationFn: api.resetForgottenPassword });
}

/* ---------- projects ---------- */
export function useCreateProject() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: api.createProject,
    onSuccess: (p) => { toast.success(t("toast.projectCreated", { name: p.name })); return invalidate("projects", "activity"); },
    onError,
  });
}
export function useUpdateProject() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ProjectInput }) => api.updateProject(id, patch),
    onSuccess: () => { toast.success(t("toast.projectSaved")); return invalidate("projects", "activity"); },
    onError,
  });
}
export function useDeleteProject() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: api.deleteProject,
    onSuccess: () => { toast.success(t("toast.projectDeleted")); return invalidate("projects", "tasks", "activity"); },
    onError,
  });
}

/* ---------- tasks ---------- */
export function useCreateTask() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: api.createTask,
    onSuccess: () => { toast.success(t("toast.taskCreated")); return invalidate("tasks", "activity"); },
    onError,
  });
}

/** Optimistic: the UI updates instantly and rolls back if the request fails. */
export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<TaskInput> }) => api.updateTask(id, patch),
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: keys.tasks });
      const prev = qc.getQueryData<Task[]>(keys.tasks);
      qc.setQueryData<Task[]>(keys.tasks, (old) => old?.map((t) => (t.id === id ? { ...t, ...patch } : t)));
      return { prev };
    },
    onError: (e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(keys.tasks, ctx.prev); onError(e); },
    onSettled: () => Promise.all(["tasks", "activity", "taskActivity"].map((g) => qc.invalidateQueries({ queryKey: [g] }))),
  });
}

export function useMoveTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, beforeId }: { id: string; status: TaskStatus; beforeId: string | null }) => api.moveTask(id, status, beforeId),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: keys.tasks });
      const prev = qc.getQueryData<Task[]>(keys.tasks);
      qc.setQueryData<Task[]>(keys.tasks, (old) => old?.map((t) => (t.id === id ? { ...t, status } : t)));
      return { prev };
    },
    onError: (e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(keys.tasks, ctx.prev); onError(e); },
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: keys.tasks }), qc.invalidateQueries({ queryKey: keys.activity })]),
  });
}

export function useDeleteTask() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: api.deleteTask,
    onSuccess: () => { toast.success(t("toast.taskDeleted")); return invalidate("tasks", "activity"); },
    onError,
  });
}

export function useBulkUpdateTasks() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ ids, patch }: { ids: string[]; patch: { status: TaskStatus } }) => api.bulkUpdateTasks(ids, patch),
    onSuccess: (_d, v) => { toast.success(t("toast.tasksUpdated", { n: v.ids.length })); return invalidate("tasks", "activity"); },
    onError,
  });
}

/* ---------- team ---------- */
export function useCreateMember() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: MemberInput & { password: string }) => api.createMember(input),
    onSuccess: (m) => { toast.success(t("toast.memberAdded", { name: m.name })); return invalidate("members", "activity"); },
    onError,
  });
}
export function useUpdateMember() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<MemberInput> }) => api.updateMember(id, patch),
    onSuccess: () => { toast.success(t("toast.profileSaved")); return invalidate("members", "me"); },
    onError,
  });
}
export function useChangePassword() {
  return useMutation({
    mutationFn: api.changePassword,
    onSuccess: () => { toast.success(t("toast.passwordChanged")); },
    onError,
  });
}
export function useResetPassword() {
  return useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) => api.resetPassword(id, password),
    onSuccess: () => { toast.success(t("toast.passwordReset")); },
    onError,
  });
}
export function useSetAccess() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, access }: { id: string; access: Access }) => api.updateMember(id, { access }),
    onSuccess: (_d, v) => { toast.success(t(v.access === "admin" ? "toast.nowAdmin" : "toast.nowEmployee")); return qc.resetQueries(); },
    onError,
  });
}
export function useRemoveMember() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: api.removeMember,
    onSuccess: () => { toast.success(t("toast.memberRemoved")); return invalidate("members", "projects", "tasks", "activity"); },
    onError,
  });
}

export function useResetDemo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.resetDemo,
    onSuccess: () => { toast.success(t("toast.demoRestored")); return qc.invalidateQueries(); },
    onError,
  });
}

/* ---------- labels ---------- */
export function useCreateLabel() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: api.createLabel,
    onSuccess: () => { toast.success(t("toast.labelCreated")); return invalidate("labels"); },
    onError,
  });
}
export function useDeleteLabel() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: api.deleteLabel,
    onSuccess: () => { toast.success(t("toast.labelDeleted")); return invalidate("labels", "tasks"); },
    onError,
  });
}

/* ---------- comments & files ---------- */
export function useAddComment(taskId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: { body: string; mentions: string[] }) => api.addComment(taskId, body),
    onSuccess: () => invalidate("comments", "tasks", "activity", "taskActivity"),
    onError,
  });
}
export function useDeleteComment() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: api.deleteComment, onSuccess: () => invalidate("comments", "tasks"), onError });
}
export function useUploadAttachment(taskId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (file: File) => api.uploadAttachment(taskId, file),
    onSuccess: () => { toast.success(t("toast.fileUploaded")); return invalidate("attachments", "tasks", "taskActivity"); },
    onError,
  });
}
export function useDeleteAttachment() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: api.deleteAttachment, onSuccess: () => invalidate("attachments", "tasks"), onError });
}

/* ---------- notifications ---------- */
export function useMarkNotificationsRead() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: (ids?: string[]) => api.markNotificationsRead(ids), onSuccess: () => invalidate("notifications") });
}
