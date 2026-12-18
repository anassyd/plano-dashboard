"use client";

import { CalendarClock, CheckSquare, Paperclip } from "lucide-react";
import { tn } from "@/lib/i18n";
import type { Member, Task } from "@/lib/types";
import { PriorityBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { cn, dueLabel, isOverdue } from "@/lib/utils";

export function TaskCard({ task, assignee, dragging, overlay }: { task: Task; assignee?: Member; dragging?: boolean; overlay?: boolean }) {
  const done = task.subtasks.filter((s) => s.done).length;
  return (
    <div
      className={cn(
        "rounded-xl border bg-surface p-3.5 text-start shadow-sm transition-shadow",
        dragging && "opacity-40",
        overlay && "rotate-2 rtl:-rotate-2 cursor-grabbing shadow-xl ring-2 ring-primary/40"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={cn("text-sm font-medium leading-snug", task.status === "done" && "text-muted-foreground line-through")}>{task.title}</p>
        <Avatar member={assignee} size="xs" />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <PriorityBadge priority={task.priority} />
        {task.dueDate && (
          <span className={cn("inline-flex items-center gap-1", isOverdue(task) && "font-medium text-destructive")}>
            <CalendarClock className="h-3.5 w-3.5" /> {dueLabel(task.dueDate)}
          </span>
        )}
        {task.attachmentCount > 0 && (
          <span className="inline-flex items-center gap-1 tabular" title={tn("n.files", task.attachmentCount)} aria-label={tn("n.files", task.attachmentCount)}>
            <Paperclip className="h-3.5 w-3.5" /> {task.attachmentCount}
          </span>
        )}
        {task.subtasks.length > 0 && (
          <span className="inline-flex items-center gap-1 tabular"><CheckSquare className="h-3.5 w-3.5" /> {done}/{task.subtasks.length}</span>
        )}
      </div>
    </div>
  );
}
