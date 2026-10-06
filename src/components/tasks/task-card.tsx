"use client";

import { CalendarClock, CheckSquare, Lock, MessageSquare, Paperclip, Repeat } from "lucide-react";
import type { Member, Task } from "@/lib/types";
import { useLabels } from "@/lib/queries";
import { PriorityBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { cn, dueLabel, isOverdue } from "@/lib/utils";
import { t } from "@/lib/i18n";

export function TaskCard({ task, assignee, blocked, dragging, overlay }: { task: Task; assignee?: Member; blocked?: boolean; dragging?: boolean; overlay?: boolean }) {
  const { data: labels = [] } = useLabels();
  const done = task.subtasks.filter((s) => s.done).length;
  const taskLabels = labels.filter((l) => task.labelIds.includes(l.id));
  return (
    <div
      className={cn(
        "rounded-xl border bg-surface p-3.5 text-start shadow-sm transition-shadow",
        dragging && "opacity-40",
        overlay && "rotate-2 cursor-grabbing shadow-xl ring-2 ring-primary/40"
      )}
    >
      {taskLabels.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {taskLabels.map((l) => <span key={l.id} className="rounded px-1.5 py-px text-[10px] font-semibold text-white" style={{ background: l.color }}>{l.name}</span>)}
        </div>
      )}
      <div className="flex items-start justify-between gap-2">
        <p className={cn("text-sm font-medium leading-snug", task.status === "done" && "text-muted-foreground line-through")}><bdi>{task.title}</bdi></p>
        <Avatar member={assignee} size="xs" />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <PriorityBadge priority={task.priority} />
        {blocked && (
          <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400"><Lock className="h-3.5 w-3.5" /> {t("card.blocked")}</span>
        )}
        {task.dueDate && (
          <span className={cn("inline-flex items-center gap-1", isOverdue(task) && "font-medium text-destructive")}>
            <CalendarClock className="h-3.5 w-3.5" /> {dueLabel(task.dueDate)}
          </span>
        )}
        {task.recurrence !== "none" && <Repeat className="h-3.5 w-3.5" aria-label={t("card.repeats")} />}
        {task.subtasks.length > 0 && (
          <span className="inline-flex items-center gap-1 tabular"><CheckSquare className="h-3.5 w-3.5" /> {done}/{task.subtasks.length}</span>
        )}
        {task.commentCount > 0 && (
          <span className="inline-flex items-center gap-1 tabular" title={t("card.comments", { n: task.commentCount })}><MessageSquare className="h-3.5 w-3.5" /> {task.commentCount}</span>
        )}
        {task.attachmentCount > 0 && (
          <span className="inline-flex items-center gap-1 tabular" title={t("card.attachments", { n: task.attachmentCount })}><Paperclip className="h-3.5 w-3.5" /> {task.attachmentCount}</span>
        )}
      </div>
    </div>
  );
}
