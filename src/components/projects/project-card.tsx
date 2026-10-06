"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { CalendarDays, ListChecks } from "lucide-react";
import type { Member, Project, Task } from "@/lib/types";
import { ProjectStatusBadge } from "@/components/ui/badge";
import { AvatarStack } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { cn, daysUntil, dueLabel, progressOf } from "@/lib/utils";
import { t } from "@/lib/i18n";

export function ProjectCard({ project, tasks, members, index }: { project: Project; tasks: Task[]; members: Member[]; index: number }) {
  const pct = progressOf(tasks);
  const open = tasks.filter((task) => task.status !== "done").length;
  const late = project.status !== "completed" && daysUntil(project.dueDate) < 0;

  return (
    <motion.div layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ delay: index * 0.03 }}>
      <Link href={`/projects/${project.id}`} className="group flex h-full flex-col rounded-xl border bg-surface p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg font-semibold text-white" style={{ background: project.color }}>
            {project.name[0]}
          </span>
          <ProjectStatusBadge status={project.status} />
        </div>
        <h3 className="mt-4 font-semibold group-hover:underline"><bdi>{project.name}</bdi></h3>
        <p className="mt-1 line-clamp-2 flex-1 text-sm text-muted-foreground"><bdi>{project.description}</bdi></p>
        <div className="mt-5 flex items-center gap-3">
          <Progress value={pct} color={project.color} />
          <span className="font-mono text-xs tabular text-muted-foreground">{pct}%</span>
        </div>
        <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1"><ListChecks className="h-3.5 w-3.5" /> {t("projects.openCount", { n: open })}</span>
            <span className={cn("inline-flex items-center gap-1", late && "font-medium text-destructive")}><CalendarDays className="h-3.5 w-3.5" /> {dueLabel(project.dueDate)}</span>
          </div>
          <AvatarStack members={members.filter((m) => project.memberIds.includes(m.id))} max={3} />
        </div>
      </Link>
    </motion.div>
  );
}
