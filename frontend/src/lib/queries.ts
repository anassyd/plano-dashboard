"use client";

import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { t, tn } from "@/lib/i18n";
import { api, type AuthResult, type LoginInput, type MemberInput, type ProjectInput, type RegisterInput, type TaskInput } from "@/lib/api";
import type { Member, Task, TaskStatus } from "@/lib/types";

export const keys = {
  me: ["me"] as const,
  members: ["members"] as const,
  projects: ["projects"] as const,
  project: (id: string) => ["projects", id] as const,
  tasks: ["tasks"] as const,
  activity: ["activity"] as const,
  attachments: (taskId: string) => ["attachments", taskId] as const,
};

/** The signed-in member: `undefined` while checking, `null` when signed out. */
export const useMe = () => useQuery({ queryKey: keys.me, queryFn: api.me, staleTime: Infinity, retry: false });

export const useMembers = () => useQuery({ queryKey: keys.members, queryFn: api.members });
export const useProjects = () => useQuery({ queryKey: keys.projects, queryFn: api.projects });
export const useProject = (id: string) => useQuery({ queryKey: keys.project(id), queryFn: () => api.project(id) });
export const useTasks = () => useQuery({ queryKey: keys.tasks, queryFn: api.tasks });
export const useActivity = () => useQuery({ queryKey: keys.activity, queryFn: api.activity });
export const useAttachments = (taskId: string) => useQuery({ queryKey: keys.attachments(taskId), queryFn: () => api.attachments(taskId) });

function useInvalidate() {
  const qc = useQueryClient();
  return (...groups: (keyof typeof keys)[]) =>
    Promise.all(groups.map((g) => qc.invalidateQueries({ queryKey: [g] })));
}

const onError = (e: unknown) => toast.error(e instanceof Error ? e.message : t("err.generic"));

/* ---------- auth ---------- */
/** Forgets everything cached for the previous user and sets who is signed in now (null = nobody). */
export function setSignedIn(qc: QueryClient, user: Member | null) {
  // Drop the previous user's data, but keep the `me` query itself: mounted
  // components observe it, and clear() would leave them watching a removed query.
  qc.removeQueries({ predicate: (q) => q.queryKey[0] !== keys.me[0] });
  qc.setQueryData(keys.me, user);
}

function useSignIn<V>(fn: (v: V) => Promise<AuthResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: ({ user }) => setSignedIn(qc, user),
  });
}
export const useLogin = () => useSignIn((v: LoginInput) => api.login(v));
export const useRegister = () => useSignIn((v: RegisterInput) => api.register(v));

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.logout().catch(() => undefined),
    onSettled: () => setSignedIn(qc, null),
  });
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
    mutationFn: ({ id, patch }: { id: string; patch: Partial<ProjectInput> }) => api.updateProject(id, patch),
    onSuccess: () => { toast.success(t("toast.projectSaved")); return invalidate("projects", "tasks", "activity"); },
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
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: keys.tasks }), qc.invalidateQueries({ queryKey: keys.activity })]),
  });
}

export function useMoveTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, index }: { id: string; status: TaskStatus; index: number }) => api.moveTask(id, status, index),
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
    mutationFn: ({ ids, patch }: { ids: string[]; patch: Partial<TaskInput> }) => api.bulkUpdateTasks(ids, patch),
    onSuccess: (_d, v) => { toast.success(tn("n.tasksUpdated", v.ids.length)); return invalidate("tasks", "activity"); },
    onError,
  });
}

/* ---------- team ---------- */
export function useCreateMember() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: MemberInput) => api.createMember(input),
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
/** Admins only: promote a member to admin or take admin rights away. */
export function useSetAdmin() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, isAdmin }: { id: string; isAdmin: boolean }) => api.updateMember(id, { isAdmin }),
    onSuccess: (m) => { toast.success(t(m.isAdmin ? "toast.nowAdmin" : "toast.noLongerAdmin", { name: m.name })); return invalidate("members", "me"); },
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

/* ---------- attachments ---------- */
export function useUploadAttachment(taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => api.uploadAttachment(taskId, file),
    onSuccess: (a) => {
      toast.success(t("toast.fileAttached", { name: a.name }));
      return Promise.all([keys.attachments(taskId), keys.tasks, keys.activity].map((queryKey) => qc.invalidateQueries({ queryKey })));
    },
    onError,
  });
}

export function useDeleteAttachment(taskId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteAttachment(id),
    onSuccess: () => {
      toast.success(t("toast.fileRemoved"));
      return Promise.all([keys.attachments(taskId), keys.tasks].map((queryKey) => qc.invalidateQueries({ queryKey })));
    },
    onError,
  });
}
