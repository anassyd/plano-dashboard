"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Lock, Plus, Repeat, Trash2, X } from "lucide-react";
import { RECURRENCES, type Task } from "@/lib/types";
import { attempt, useDeleteTask, useLabels, useMe, useMembers, useProjects, useTasks, useUpdateTask } from "@/lib/queries";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PriorityBadge, StatusBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { TaskForm, toTaskInput } from "@/components/tasks/task-form";
import { TaskAttachments, TaskComments, TaskHistory } from "@/components/tasks/task-collab";
import { cn, dueLabel, isOverdue } from "@/lib/utils";
import { fmt, t } from "@/lib/i18n";

/** Slide-over with task details, subtasks, files, comments and history. */
export function TaskSheet({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const [editing, setEditing] = useState(false);
  const [newSub, setNewSub] = useState("");
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const { data: members = [] } = useMembers();
  const { data: projects = [] } = useProjects();
  const { data: labels = [] } = useLabels();
  const { data: tasks = [] } = useTasks();
  const { me, isAdmin } = useMe();

  const close = () => { setEditing(false); setNewSub(""); onClose(); };
  if (!task) return <Dialog open={false} onClose={close} title="" side="right">{null}</Dialog>;

  // Employees can open any task in their projects but only change their own (the server enforces this too).
  const canEdit = isAdmin || task.assigneeId === me?.id;
  const project = projects.find((p) => p.id === task.projectId);
  const assignee = members.find((m) => m.id === task.assigneeId);
  const doneSubs = task.subtasks.filter((s) => s.done).length;
  const taskLabels = labels.filter((l) => task.labelIds.includes(l.id));
  const blockers = tasks.filter((x) => task.blockedByIds.includes(x.id));
  const openBlockers = blockers.filter((x) => x.status !== "done");

  const setSubtasks = (subtasks: Task["subtasks"]) => update.mutate({ id: task.id, patch: { subtasks } });

  return (
    <Dialog open={!!task} onClose={close} side="right" title={editing ? t("taskSheet.edit") : task.title} description={project?.name}>
      {editing ? (
        <TaskForm
          taskId={task.id}
          defaults={{
            title: task.title,
            description: task.description,
            projectId: task.projectId,
            status: task.status,
            priority: task.priority,
            assigneeId: task.assigneeId ?? "",
            dueDate: task.dueDate ?? "",
            labelIds: task.labelIds,
            blockedByIds: task.blockedByIds,
            recurrence: task.recurrence,
          }}
          submitLabel={t("common.saveChanges")}
          onCancel={() => setEditing(false)}
          onSubmit={async (v) => {
            if ((await attempt(update.mutateAsync({ id: task.id, patch: toTaskInput(v) }))).ok) setEditing(false);
          }}
        />
      ) : (
        <div className="space-y-6">
          {!canEdit && <p className="flex items-center gap-2 rounded-lg bg-secondary px-3 py-2 text-xs text-muted-foreground"><Lock className="h-3.5 w-3.5 flex-none" />{t("taskSheet.readOnly")}</p>}

          <dl className="grid grid-cols-[110px_1fr] items-center gap-y-3 text-sm">
            <dt className="text-muted-foreground">{t("taskSheet.status")}</dt>
            <dd><StatusBadge status={task.status} /></dd>
            <dt className="text-muted-foreground">{t("taskSheet.priority")}</dt>
            <dd><PriorityBadge priority={task.priority} /></dd>
            <dt className="text-muted-foreground">{t("taskSheet.assignee")}</dt>
            <dd className="flex items-center gap-2"><Avatar member={assignee} size="xs" />{assignee?.name ?? t("common.unassigned")}</dd>
            <dt className="text-muted-foreground">{t("taskSheet.due")}</dt>
            <dd className={cn(isOverdue(task) && "font-medium text-destructive")}>
              {task.dueDate ? `${fmt(task.dueDate, "weekdayShort")} · ${dueLabel(task.dueDate)}` : t("common.noDate")}
            </dd>
            {task.recurrence !== "none" && (
              <>
                <dt className="text-muted-foreground">{t("taskSheet.repeats")}</dt>
                <dd className="flex items-center gap-1.5"><Repeat className="h-3.5 w-3.5 text-muted-foreground" />{RECURRENCES.find((r) => r.value === task.recurrence)?.label}</dd>
              </>
            )}
            {taskLabels.length > 0 && (
              <>
                <dt className="text-muted-foreground">{t("taskSheet.labels")}</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {taskLabels.map((l) => <span key={l.id} className="rounded-full px-2 py-0.5 text-xs font-medium text-white" style={{ background: l.color }}>{l.name}</span>)}
                </dd>
              </>
            )}
            {blockers.length > 0 && (
              <>
                <dt className="self-start text-muted-foreground">{t("taskSheet.blockedBy")}</dt>
                <dd>
                  <ul className="space-y-1">
                    {blockers.map((b) => (
                      <li key={b.id} className={cn("flex items-center gap-1.5", b.status === "done" ? "text-muted-foreground line-through" : "font-medium")}>
                        {b.status === "done" ? <Check className="h-3.5 w-3.5 flex-none" /> : <Lock className="h-3.5 w-3.5 flex-none text-amber-600" />}
                        <bdi className="truncate">{b.title}</bdi>
                      </li>
                    ))}
                  </ul>
                </dd>
              </>
            )}
          </dl>

          <div>
            <p className="mb-2 text-sm font-semibold">{t("taskSheet.description")}</p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground"><bdi>{task.description || t("taskSheet.noDescription")}</bdi></p>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">{t("taskSheet.subtasks")}</p>
              {task.subtasks.length > 0 && <span className="text-xs text-muted-foreground tabular">{doneSubs}/{task.subtasks.length}</span>}
            </div>
            {task.subtasks.length > 0 && <Progress value={(doneSubs / task.subtasks.length) * 100} className="mb-3" />}
            <ul className="space-y-1">
              <AnimatePresence initial={false}>
                {task.subtasks.map((s) => (
                  <motion.li key={s.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="group flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-secondary">
                    <button
                      disabled={!canEdit}
                      onClick={() => setSubtasks(task.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))}
                      aria-label={t(s.done ? "taskSheet.markSubNotDone" : "taskSheet.markSubDone", { title: s.title })}
                      className={cn("grid h-5 w-5 flex-none place-items-center rounded-md border-2 transition disabled:cursor-default", s.done ? "border-primary bg-primary text-primary-foreground" : "border-input")}
                    >
                      {s.done && <Check className="h-3 w-3" strokeWidth={3} />}
                    </button>
                    <span className={cn("flex-1 text-sm", s.done && "text-muted-foreground line-through")}>{s.title}</span>
                    {canEdit && (
                      <button onClick={() => setSubtasks(task.subtasks.filter((x) => x.id !== s.id))} aria-label={t("taskSheet.removeSub", { title: s.title })} className="opacity-0 group-hover:opacity-100 focus:opacity-100">
                        <X className="h-4 w-4 text-muted-foreground" />
                      </button>
                    )}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            {canEdit && (
              <form
                className="mt-2 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newSub.trim()) return;
                  setSubtasks([...task.subtasks, { id: `s${Date.now()}`, title: newSub.trim(), done: false }]);
                  setNewSub("");
                }}
              >
                <Input value={newSub} onChange={(e) => setNewSub(e.target.value)} placeholder={t("taskSheet.addSubPlaceholder")} aria-label={t("taskSheet.newSub")} className="h-9" />
                <Button type="submit" variant="outline" size="icon" aria-label={t("taskSheet.addSub")}><Plus /></Button>
              </form>
            )}
          </div>

          {canEdit && (
            <div className="flex flex-wrap gap-2 border-t pt-5">
              {task.status !== "done" && (
                <Button
                  onClick={() => update.mutate({ id: task.id, patch: { status: "done" } })}
                  disabled={openBlockers.length > 0}
                  title={openBlockers.length ? t("err.blocked", { title: openBlockers[0].title }) : undefined}
                >
                  <Check /> {t("common.markDone")}
                </Button>
              )}
              <Button variant="outline" onClick={() => setEditing(true)}>{t("common.edit")}</Button>
              <Button
                variant="ghost"
                className="ms-auto text-destructive"
                onClick={async () => {
                  if (!confirm(t("taskSheet.confirmDelete", { title: task.title }))) return;
                  if ((await attempt(remove.mutateAsync(task.id))).ok) close();
                }}
              >
                <Trash2 /> {t("common.delete")}
              </Button>
            </div>
          )}

          <div className="space-y-6 border-t pt-5">
            <TaskAttachments task={task} canEdit={canEdit} />
            <TaskComments task={task} />
            <TaskHistory task={task} />
          </div>
        </div>
      )}
    </Dialog>
  );
}
