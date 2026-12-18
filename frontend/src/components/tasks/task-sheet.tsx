"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Plus, Trash2, X } from "lucide-react";
import type { Task } from "@/lib/types";
import { useDeleteTask, useMembers, useProjects, useUpdateTask } from "@/lib/queries";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PriorityBadge, StatusBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { TaskForm, toTaskInput } from "@/components/tasks/task-form";
import { TaskAttachments } from "@/components/tasks/task-attachments";
import { cn, dueLabel, fmt, isOverdue } from "@/lib/utils";
import { t } from "@/lib/i18n";

/** Slide-over with task details, subtasks checklist, edit and delete. */
export function TaskSheet({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const [editing, setEditing] = useState(false);
  const [newSub, setNewSub] = useState("");
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const { data: members = [] } = useMembers();
  const { data: projects = [] } = useProjects();

  const close = () => { setEditing(false); setNewSub(""); onClose(); };
  if (!task) return <Dialog open={false} onClose={close} title="" side="right">{null}</Dialog>;

  const project = projects.find((p) => p.id === task.projectId);
  const assignee = members.find((m) => m.id === task.assigneeId);
  const doneSubs = task.subtasks.filter((s) => s.done).length;

  const setSubtasks = (subtasks: Task["subtasks"]) => update.mutate({ id: task.id, patch: { subtasks } });

  return (
    <Dialog open={!!task} onClose={close} side="right" title={editing ? t("tasks.edit") : task.title} description={project?.name}>
      {editing ? (
        <TaskForm
          defaults={{
            title: task.title,
            description: task.description,
            projectId: task.projectId,
            status: task.status,
            priority: task.priority,
            assigneeId: task.assigneeId ?? "",
            dueDate: task.dueDate ?? "",
          }}
          submitLabel={t("common.save")}
          onCancel={() => setEditing(false)}
          onSubmit={async (v) => {
            await update.mutateAsync({ id: task.id, patch: toTaskInput(v) });
            setEditing(false);
          }}
        />
      ) : (
        <div className="space-y-6">
          <dl className="grid grid-cols-[120px_1fr] items-center gap-y-3 text-sm">
            <dt className="text-muted-foreground">{t("tasks.status")}</dt>
            <dd><StatusBadge status={task.status} /></dd>
            <dt className="text-muted-foreground">{t("tasks.priority")}</dt>
            <dd><PriorityBadge priority={task.priority} /></dd>
            <dt className="text-muted-foreground">{t("tasks.assignee")}</dt>
            <dd className="flex items-center gap-2"><Avatar member={assignee} size="xs" />{assignee?.name ?? t("common.unassigned")}</dd>
            <dt className="text-muted-foreground">{t("tasks.colDue")}</dt>
            <dd className={cn(isOverdue(task) && "font-medium text-destructive")}>
              {task.dueDate ? `${fmt(task.dueDate, "EEE, MMM d")} · ${dueLabel(task.dueDate)}` : t("tasks.noDate")}
            </dd>
          </dl>

          <div>
            <p className="mb-2 text-sm font-semibold">{t("tasks.descriptionLabel")}</p>
            <p dir="auto" className="whitespace-pre-wrap ltr:text-left rtl:text-right text-sm leading-relaxed text-muted-foreground">{task.description || t("tasks.noDescription")}</p>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">{t("tasks.subtasks")}</p>
              {task.subtasks.length > 0 && <span className="text-xs text-muted-foreground tabular">{doneSubs}/{task.subtasks.length}</span>}
            </div>
            {task.subtasks.length > 0 && <Progress value={(doneSubs / task.subtasks.length) * 100} className="mb-3" />}
            <ul className="space-y-1">
              <AnimatePresence initial={false}>
                {task.subtasks.map((s) => (
                  <motion.li key={s.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="group flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-secondary">
                    <button
                      onClick={() => setSubtasks(task.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))}
                      aria-label={t(s.done ? "tasks.markSubUndone" : "tasks.markSubDone", { title: s.title })}
                      className={cn("grid h-5 w-5 flex-none place-items-center rounded-md border-2 transition", s.done ? "border-primary bg-primary text-primary-foreground" : "border-input")}
                    >
                      {s.done && <Check className="h-3 w-3" strokeWidth={3} />}
                    </button>
                    <span className={cn("flex-1 text-sm", s.done && "text-muted-foreground line-through")}>{s.title}</span>
                    <button onClick={() => setSubtasks(task.subtasks.filter((x) => x.id !== s.id))} aria-label={t("tasks.removeSub", { title: s.title })} className="opacity-0 group-hover:opacity-100 focus:opacity-100">
                      <X className="h-4 w-4 text-muted-foreground" />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newSub.trim()) return;
                setSubtasks([...task.subtasks, { id: `s${Date.now()}`, title: newSub.trim(), done: false }]);
                setNewSub("");
              }}
            >
              <Input value={newSub} onChange={(e) => setNewSub(e.target.value)} placeholder={t("tasks.addSubtask")} aria-label={t("tasks.newSubtask")} className="h-9" />
              <Button type="submit" variant="outline" size="icon" aria-label={t("tasks.addSubtaskBtn")}><Plus /></Button>
            </form>
          </div>

          <TaskAttachments taskId={task.id} />

          <div className="flex flex-wrap gap-2 border-t pt-5">
            {task.status !== "done" && (
              <Button onClick={() => update.mutate({ id: task.id, patch: { status: "done" } })}><Check /> {t("tasks.markDone")}</Button>
            )}
            <Button variant="outline" onClick={() => setEditing(true)}>{t("common.edit")}</Button>
            <Button
              variant="ghost"
              className="ms-auto text-destructive"
              onClick={async () => {
                if (!confirm(t("tasks.confirmDelete", { title: task.title }))) return;
                await remove.mutateAsync(task.id);
                close();
              }}
            >
              <Trash2 /> {t("common.delete")}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
