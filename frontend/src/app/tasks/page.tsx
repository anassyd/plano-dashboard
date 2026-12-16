"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, ArrowUpDown, Check, Download, ListChecks, Plus, Search } from "lucide-react";
import { useBulkUpdateTasks, useMe, useMembers, useProjects, useTasks } from "@/lib/queries";
import { PRIORITIES, STATUSES, type Task } from "@/lib/types";
import { useUI } from "@/store/ui";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PriorityBadge, StatusBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { selectClass } from "@/components/ui/form-field";
import { TaskSheet } from "@/components/tasks/task-sheet";
import { cn, downloadCSV, dueLabel, isOverdue } from "@/lib/utils";
import { t, t as tr } from "@/lib/i18n";

type SortKey = "title" | "project" | "status" | "priority" | "assignee" | "dueDate";
const PAGE = 12;
const PRIORITY_RANK = { urgent: 0, high: 1, medium: 2, low: 3 };
const STATUS_RANK = { todo: 0, in_progress: 1, review: 2, done: 3 };

export default function TasksPage() {
  const { data: me } = useMe();
  const { data: tasks, isLoading } = useTasks();
  const { data: projects = [] } = useProjects();
  const { data: members = [] } = useMembers();
  const bulk = useBulkUpdateTasks();
  const openNewTask = useUI((s) => s.openNewTask);

  const [q, setQ] = useState("");
  const [scope, setScope] = useState<"all" | "mine">("all");
  const [status, setStatus] = useState("open");
  const [priority, setPriority] = useState("all");
  const [project, setProject] = useState("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "dueDate", dir: 1 });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);

  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? "";
  const memberName = (id: string | null) => members.find((m) => m.id === id)?.name ?? "";

  const rows = useMemo(() => {
    const list = (tasks ?? []).filter(
      (t) =>
        t.title.toLowerCase().includes(q.toLowerCase()) &&
        (scope === "all" || t.assigneeId === me?.id) &&
        (status === "all" || (status === "open" ? t.status !== "done" : t.status === status)) &&
        (priority === "all" || t.priority === priority) &&
        (project === "all" || t.projectId === project)
    );
    const val = (t: Task): string | number => {
      switch (sort.key) {
        case "title": return t.title.toLowerCase();
        case "project": return projectName(t.projectId).toLowerCase();
        case "status": return STATUS_RANK[t.status];
        case "priority": return PRIORITY_RANK[t.priority];
        case "assignee": return memberName(t.assigneeId).toLowerCase() || "~";
        case "dueDate": return t.dueDate ?? "9999";
      }
    };
    return list.sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0) * sort.dir);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, q, scope, status, priority, project, sort, projects, members, me?.id]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(page, pages);
  const pageRows = rows.slice((current - 1) * PAGE, current * PAGE);
  const allOnPage = pageRows.length > 0 && pageRows.every((t) => selected.has(t.id));
  const openTask = tasks?.find((t) => t.id === openId) ?? null;

  const toggleSort = (key: SortKey) => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : 1 }));
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };

  const exportCSV = () =>
    downloadCSV(`plano-tasks-${new Date().toISOString().slice(0, 10)}.csv`, [
      [t("tasks.titleLabel"), t("tasks.colProject"), t("tasks.colStatus"), t("tasks.colPriority"), t("tasks.colAssignee"), t("tasks.colDueDate")],
      ...rows.map((t) => [t.title, projectName(t.projectId), STATUSES.find((s) => s.value === t.status)!.label, PRIORITIES.find((p) => p.value === t.priority)!.label, memberName(t.assigneeId), t.dueDate ?? ""]),
    ]);

  const SortHead = ({ k, label, className }: { k: SortKey; label: string; className?: string }) => (
    <th scope="col" className={cn("px-3 py-3 font-medium", className)} aria-sort={sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
      <button onClick={() => toggleSort(k)} className="inline-flex items-center gap-1 hover:text-foreground">
        {label}
        {sort.key === k ? (sort.dir === 1 ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />) : <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />}
      </button>
    </th>
  );

  return (
    <>
      <PageHeader
        title={t("tasks.title")}
        description={t("tasks.description")}
        actions={
          <>
            <Button variant="outline" onClick={exportCSV} disabled={!rows.length}><Download /> {t("tasks.export")}</Button>
            <Button onClick={() => openNewTask(null)}><Plus /> {t("tasks.new")}</Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-lg bg-secondary p-1">
          {(["all", "mine"] as const).map((s) => (
            <button key={s} onClick={() => { setScope(s); setPage(1); }} aria-pressed={scope === s} className={cn("rounded-md px-3 py-1.5 text-sm font-medium", scope === s ? "bg-surface shadow-sm" : "text-muted-foreground")}>
              {s === "all" ? t("tasks.everyone") : t("tasks.mine")}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => resetPage(setQ)(e.target.value)} placeholder={t("tasks.search")} aria-label={t("tasks.search")} className="h-9 ps-9" />
        </div>
        <select value={status} onChange={(e) => resetPage(setStatus)(e.target.value)} aria-label={t("tasks.colStatus")} className={cn(selectClass, "h-9 w-auto")}>
          <option value="open">{t("tasks.open")}</option>
          <option value="all">{t("tasks.anyStatus")}</option>
          {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <select value={priority} onChange={(e) => resetPage(setPriority)(e.target.value)} aria-label={t("tasks.colPriority")} className={cn(selectClass, "h-9 w-auto")}>
          <option value="all">{t("tasks.anyPriority")}</option>
          {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        <select value={project} onChange={(e) => resetPage(setProject)(e.target.value)} aria-label={t("tasks.colProject")} className={cn(selectClass, "h-9 w-auto max-w-[200px]")}>
          <option value="all">{t("tasks.allProjects")}</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      <AnimatePresence>
        {selected.size > 0 && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mb-3 flex items-center gap-3 rounded-lg bg-foreground px-4 py-2.5 text-sm text-background">
            <span className="font-medium">{t("tasks.selected", { n: selected.size })}</span>
            <Button size="sm" variant="secondary" onClick={() => { bulk.mutate({ ids: [...selected], patch: { status: "done" } }); setSelected(new Set()); }}>
              <Check /> {t("tasks.markDone")}
            </Button>
            <button onClick={() => setSelected(new Set())} className="ms-auto text-sm opacity-80 hover:opacity-100">{t("common.clear")}</button>
          </motion.div>
        )}
      </AnimatePresence>

      {isLoading ? (
        <Skeleton className="h-[520px]" />
      ) : rows.length === 0 ? (
        <EmptyState icon={ListChecks} title={t("tasks.empty")} description={t("tasks.emptyHint")} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-start text-sm">
              <thead className="border-b bg-secondary/50 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="w-10 px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label={t("tasks.selectAll")}
                      checked={allOnPage}
                      onChange={() => setSelected((s) => { const n = new Set(s); pageRows.forEach((t) => (allOnPage ? n.delete(t.id) : n.add(t.id))); return n; })}
                      className="h-4 w-4 accent-[hsl(var(--primary))]"
                    />
                  </th>
                  <SortHead k="title" label={t("tasks.colTask")} />
                  <SortHead k="project" label={t("tasks.colProject")} />
                  <SortHead k="status" label={t("tasks.colStatus")} />
                  <SortHead k="priority" label={t("tasks.colPriority")} />
                  <SortHead k="assignee" label={t("tasks.colAssignee")} />
                  <SortHead k="dueDate" label={t("tasks.colDue")} className="text-end" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {pageRows.map((t) => {
                  const p = projects.find((x) => x.id === t.projectId);
                  const m = members.find((x) => x.id === t.assigneeId);
                  return (
                    <tr key={t.id} className={cn("cursor-pointer hover:bg-secondary/40", selected.has(t.id) && "bg-accent/50")} onClick={() => setOpenId(t.id)}>
                      <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" aria-label={tr("tasks.select", { title: t.title })} checked={selected.has(t.id)} onChange={() => toggle(t.id)} className="h-4 w-4 accent-[hsl(var(--primary))]" />
                      </td>
                      <td className="max-w-[280px] px-3 py-2.5">
                        <button className={cn("truncate text-start font-medium hover:underline", t.status === "done" && "text-muted-foreground line-through")} onClick={(e) => { e.stopPropagation(); setOpenId(t.id); }}>
                          {t.title}
                        </button>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="inline-flex items-center gap-2 text-muted-foreground"><span className="h-2 w-2 rounded-[2px]" style={{ background: p?.color }} />{p?.name}</span>
                      </td>
                      <td className="px-3 py-2.5"><StatusBadge status={t.status} /></td>
                      <td className="px-3 py-2.5"><PriorityBadge priority={t.priority} /></td>
                      <td className="px-3 py-2.5"><span className="inline-flex items-center gap-2"><Avatar member={m} size="xs" /><span className="text-muted-foreground">{m?.name ?? "—"}</span></span></td>
                      <td className={cn("px-3 py-2.5 text-end text-xs", isOverdue(t) ? "font-medium text-destructive" : "text-muted-foreground")}>{t.dueDate ? dueLabel(t.dueDate) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t px-4 py-3 text-sm text-muted-foreground">
            <span className="tabular">{t("tasks.range", { from: (current - 1) * PAGE + 1, to: Math.min(current * PAGE, rows.length), total: rows.length })}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={current === 1} onClick={() => setPage(current - 1)}>{t("tasks.previous")}</Button>
              <Button variant="outline" size="sm" disabled={current === pages} onClick={() => setPage(current + 1)}>{t("tasks.next")}</Button>
            </div>
          </div>
        </div>
      )}

      <TaskSheet task={openTask} onClose={() => setOpenId(null)} />
    </>
  );
}
