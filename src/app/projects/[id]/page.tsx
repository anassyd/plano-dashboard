"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CalendarDays, FolderX, Pencil, Search, Trash2 } from "lucide-react";
import { attempt, useLabels, useCreateTask, useDeleteProject, useMe, useMembers, useProjects, useTasks, useUpdateProject } from "@/lib/queries";
import { PRIORITIES, type TaskStatus } from "@/lib/types";
import { KanbanBoard } from "@/components/tasks/kanban-board";
import { TaskSheet } from "@/components/tasks/task-sheet";
import { TaskForm, toTaskInput } from "@/components/tasks/task-form";
import { ProjectForm } from "@/components/projects/project-form";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { AvatarStack } from "@/components/ui/avatar";
import { ProjectStatusBadge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { selectClass } from "@/components/ui/form-field";
import { cn, daysUntil, dueLabel, progressOf } from "@/lib/utils";
import { fmt, t } from "@/lib/i18n";

function ProjectView() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data: projects, isLoading } = useProjects();
  const { data: allTasks = [] } = useTasks();
  const { data: members = [] } = useMembers();
  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();
  const createTask = useCreateTask();
  const { isAdmin } = useMe();

  const [q, setQ] = useState("");
  const [assignee, setAssignee] = useState("all");
  const [priority, setPriority] = useState("all");
  const [label, setLabel] = useState("all");
  const { data: labels = [] } = useLabels();
  const [editing, setEditing] = useState(false);
  const [addTo, setAddTo] = useState<TaskStatus | null>(null);

  const project = projects?.find((p) => p.id === id);
  const tasks = useMemo(() => allTasks.filter((task) => task.projectId === id), [allTasks, id]);
  const visible = tasks.filter(
    (task) =>
      task.title.toLowerCase().includes(q.toLowerCase()) &&
      (assignee === "all" || (assignee === "none" ? !task.assigneeId : task.assigneeId === assignee)) &&
      (priority === "all" || task.priority === priority) &&
      (label === "all" || task.labelIds.includes(label))
  );
  const openTaskId = params.get("task");
  const openTask = tasks.find((task) => task.id === openTaskId) ?? null;
  const setTaskParam = (taskId: string | null) => router.replace(taskId ? `${pathname}?task=${taskId}` : pathname, { scroll: false });

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-28" /><Skeleton className="h-[480px]" /></div>;
  if (!project) {
    return <EmptyState icon={FolderX} title={t("project.notFound")} description={t("project.notFoundHint")} action={<Button asChild><Link href="/projects">{t("project.back")}</Link></Button>} />;
  }

  const pct = progressOf(tasks);
  const team = members.filter((m) => project.memberIds.includes(m.id));
  const late = project.status !== "completed" && daysUntil(project.dueDate) < 0;
  const filtered = q || assignee !== "all" || priority !== "all" || label !== "all";

  return (
    <>
      <Link href="/projects" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" /> {t("nav.projects")}
      </Link>

      <div className="mb-6 rounded-xl border bg-surface p-5">
        <div className="flex flex-wrap items-start gap-4">
          <span className="grid h-12 w-12 flex-none place-items-center rounded-xl text-lg font-semibold text-white" style={{ background: project.color }}>{project.name[0]}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight"><bdi>{project.name}</bdi></h1>
              <ProjectStatusBadge status={project.status} />
            </div>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground"><bdi>{project.description}</bdi></p>
          </div>
          {isAdmin && <div className="flex gap-2">
            <Button variant="outline" size="sm" className="h-9" onClick={() => setEditing(true)}><Pencil /> {t("common.edit")}</Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive"
              aria-label={t("project.delete")}
              onClick={async () => {
                if (!confirm(t("project.confirmDelete", { name: project.name, n: tasks.length }))) return;
                if ((await attempt(deleteProject.mutateAsync(project.id))).ok) router.push("/projects");
              }}
            >
              <Trash2 />
            </Button>
          </div>}
        </div>
        <div className="mt-5 grid gap-4 border-t pt-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted-foreground">{t("project.progress")}</p>
            <div className="mt-1.5 flex items-center gap-3"><Progress value={pct} color={project.color} /><span className="font-mono text-xs tabular">{pct}%</span></div>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("project.timeline")}</p>
            <p className="mt-1 flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4 text-muted-foreground" />
              {fmt(project.startDate, "short")} – {fmt(project.dueDate, "medium")}
              <span className={cn("text-xs", late ? "font-medium text-destructive" : "text-muted-foreground")}>({dueLabel(project.dueDate)})</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("project.team")}</p>
            <div className="mt-1"><AvatarStack members={team} max={6} /></div>
          </div>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-60">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("project.filterTasks")} aria-label={t("project.filterTasks")} className="h-9 ps-9" />
        </div>
        <select value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label={t("project.filterAssignee")} className={cn(selectClass, "h-9 w-auto")}>
          <option value="all">{t("common.everyone")}</option>
          <option value="none">{t("common.unassigned")}</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select value={priority} onChange={(e) => setPriority(e.target.value)} aria-label={t("project.filterPriority")} className={cn(selectClass, "h-9 w-auto")}>
          <option value="all">{t("common.anyPriority")}</option>
          {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        {labels.length > 0 && (
          <select value={label} onChange={(e) => setLabel(e.target.value)} aria-label={t("project.filterLabel")} className={cn(selectClass, "h-9 w-auto")}>
            <option value="all">{t("common.anyLabel")}</option>
            {labels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        )}
        {filtered && <Button variant="ghost" size="sm" className="h-9" onClick={() => { setQ(""); setAssignee("all"); setPriority("all"); setLabel("all"); }}>{t("common.clear")}</Button>}
        <p className="ms-auto hidden text-xs text-muted-foreground md:block">{t("project.dragHint")}</p>
      </div>

      <KanbanBoard tasks={visible} members={members} onOpen={(taskId) => setTaskParam(taskId)} onAdd={setAddTo} />

      <TaskSheet task={openTask} onClose={() => setTaskParam(null)} />

      <Dialog open={!!addTo} onClose={() => setAddTo(null)} title={t("common.newTask")} description={project.name}>
        {addTo && (
          <TaskForm
            defaults={{ projectId: project.id, status: addTo }}
            submitLabel={t("common.createTask")}
            onCancel={() => setAddTo(null)}
            onSubmit={async (v) => {
              if ((await attempt(createTask.mutateAsync({ ...toTaskInput(v), subtasks: [] }))).ok) setAddTo(null);
            }}
          />
        )}
      </Dialog>

      <Dialog open={editing} onClose={() => setEditing(false)} title={t("project.edit")}>
        {editing && (
          <ProjectForm
            defaults={{ name: project.name, description: project.description, color: project.color, status: project.status, startDate: project.startDate, dueDate: project.dueDate, memberIds: project.memberIds }}
            submitLabel={t("common.saveChanges")}
            onCancel={() => setEditing(false)}
            onSubmit={async (v) => {
              if ((await attempt(updateProject.mutateAsync({ id: project.id, patch: v }))).ok) setEditing(false);
            }}
          />
        )}
      </Dialog>
    </>
  );
}

export default function ProjectPage() {
  return (
    <Suspense>
      <ProjectView />
    </Suspense>
  );
}
