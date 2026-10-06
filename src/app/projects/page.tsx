"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { FolderKanban, Plus, Search } from "lucide-react";
import { attempt, useCreateProject, useMe, useMembers, useProjects, useTasks } from "@/lib/queries";
import { PROJECT_STATUSES, type ProjectStatus } from "@/lib/types";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ProjectCard } from "@/components/projects/project-card";
import { ProjectForm } from "@/components/projects/project-form";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

function ProjectsView() {
  const { data: projects, isLoading } = useProjects();
  const { data: tasks = [] } = useTasks();
  const { data: members = [] } = useMembers();
  const create = useCreateProject();
  const { isAdmin } = useMe();
  const router = useRouter();
  const params = useSearchParams();
  const [filter, setFilter] = useState<ProjectStatus | "all">("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);

  // /projects?new=1 (from the command palette) opens the form.
  useEffect(() => {
    if (params.get("new")) { setOpen(isAdmin); router.replace("/projects"); }
  }, [params, router, isAdmin]);

  const list = (projects ?? []).filter(
    (p) => (filter === "all" || p.status === filter) && p.name.toLowerCase().includes(q.toLowerCase())
  );
  const counts = (s: ProjectStatus | "all") => (projects ?? []).filter((p) => s === "all" || p.status === s).length;

  return (
    <>
      <PageHeader
        title={t("projects.title")}
        description={t(isAdmin ? "projects.descriptionAdmin" : "projects.descriptionEmployee")}
        actions={isAdmin && <Button onClick={() => setOpen(true)}><Plus /> {t("projects.new")}</Button>}
      />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-lg bg-secondary p-1" role="tablist" aria-label={t("projects.filterByStatus")}>
          {(["all", ...PROJECT_STATUSES.map((s) => s.value)] as const).map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={filter === s}
              onClick={() => setFilter(s)}
              className={cn("flex-none whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition", filter === s ? "bg-surface shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              {s === "all" ? t("projects.all") : PROJECT_STATUSES.find((x) => x.value === s)!.label}
              <span className="ms-1.5 text-xs text-muted-foreground tabular">{counts(s)}</span>
            </button>
          ))}
        </div>
        <div className="relative ms-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("projects.search")} aria-label={t("projects.search")} className="h-9 ps-9" />
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-56" />)}</div>
      ) : list.length === 0 ? (
        <EmptyState icon={FolderKanban} title={t("projects.empty")} description={t(q ? "projects.emptySearch" : isAdmin ? "projects.emptyAdmin" : "projects.emptyEmployee")} action={isAdmin && !q && <Button onClick={() => setOpen(true)}><Plus /> {t("projects.new")}</Button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {list.map((p, i) => (
              <ProjectCard key={p.id} project={p} index={i} tasks={tasks.filter((task) => task.projectId === p.id)} members={members} />
            ))}
          </AnimatePresence>
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title={t("projects.new")}>
        <ProjectForm
          submitLabel={t("projects.create")}
          onCancel={() => setOpen(false)}
          onSubmit={async (v) => {
            const res = await attempt(create.mutateAsync(v));
            if (!res.ok) return;
            setOpen(false);
            router.push(`/projects/${res.data.id}`);
          }}
        />
      </Dialog>
    </>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense>
      <ProjectsView />
    </Suspense>
  );
}
