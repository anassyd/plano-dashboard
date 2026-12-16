"use client";

import Link from "next/link";
import { startOfWeek, parseISO } from "date-fns";
import { AlertTriangle, CheckCircle2, FolderKanban, Gauge, Plus } from "lucide-react";
import { useActivity, useMe, useMembers, useProjects, useTasks } from "@/lib/queries";
import { useUI } from "@/store/ui";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { StatusDonut, ThroughputChart } from "@/components/dashboard/charts";
import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { Card, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { AvatarStack, Avatar } from "@/components/ui/avatar";
import { PriorityBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, daysUntil, dueLabel, fmt, isOverdue, progressOf } from "@/lib/utils";
import { t, tn } from "@/lib/i18n";

export default function OverviewPage() {
  const { data: tasks, isLoading } = useTasks();
  const { data: projects = [] } = useProjects();
  const { data: members = [] } = useMembers();
  const { data: activity = [] } = useActivity();
  const openNewTask = useUI((s) => s.openNewTask);
  const { data: me } = useMe();

  if (isLoading || !tasks) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32" />)}</div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 6 });
  const activeProjects = projects.filter((p) => p.status === "active");
  const doneThisWeek = tasks.filter((t) => t.completedAt && parseISO(t.completedAt) >= weekStart).length;
  const overdue = tasks.filter(isOverdue);
  const open = tasks.filter((t) => t.status !== "done");
  const onTime = tasks.filter((t) => t.status === "done" && t.dueDate && t.completedAt && t.completedAt.slice(0, 10) <= t.dueDate).length;
  const doneWithDate = tasks.filter((t) => t.status === "done" && t.dueDate).length;
  const myTasks = open.filter((t) => t.assigneeId === me?.id).sort((a, b) => (a.dueDate ?? "9").localeCompare(b.dueDate ?? "9"));
  const upcoming = open.filter((t) => t.dueDate && daysUntil(t.dueDate) <= 7).sort((a, b) => a.dueDate!.localeCompare(b.dueDate!)).slice(0, 6);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "home.morning" : hour < 18 ? "home.afternoon" : "home.evening";
  const firstName = me?.name.split(" ")[0] ?? t("home.there");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{fmt(new Date(), "EEEE, MMMM d")}</p>
          <h1 className="text-2xl font-bold tracking-tight">{t(greeting, { name: firstName })}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {tn("n.openTasks", myTasks.length)}
            {overdue.length > 0 && <span className="font-medium text-destructive">{t("home.overdueSuffix", { n: overdue.length })}</span>}.
          </p>
        </div>
        <Button onClick={() => openNewTask(null)}><Plus /> {t("tasks.new")}</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard index={0} label={t("home.activeProjects")} value={activeProjects.length} hint={tn("n.projectsTotal", projects.length)} icon={FolderKanban} />
        <KpiCard index={1} label={t("home.doneThisWeek")} value={doneThisWeek} hint={t("home.doneThisWeekHint")} icon={CheckCircle2} />
        <KpiCard index={2} label={t("home.overdue")} value={overdue.length} hint={tn("n.openAcross", open.length)} icon={AlertTriangle} tone={overdue.length ? "danger" : "default"} />
        <KpiCard index={3} label={t("home.onTime")} value={doneWithDate ? Math.round((onTime / doneWithDate) * 100) : 0} suffix="%" hint={t("home.onTimeHint")} icon={Gauge} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={t("home.throughput")} description={t("home.throughputHint")} />
          <div className="px-3 pb-4"><ThroughputChart tasks={tasks} /></div>
        </Card>
        <Card>
          <CardHeader title={t("home.status")} description={t("home.statusHint")} />
          <div className="px-5 pb-5"><StatusDonut tasks={tasks} /></div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={t("home.progress")} action={<Link href="/projects" className="text-sm font-medium text-primary hover:underline">{t("home.allProjects")}</Link>} />
          <ul className="divide-y">
            {projects.filter((p) => p.status !== "completed").map((p) => {
              const pt = tasks.filter((t) => t.projectId === p.id);
              const pct = progressOf(pt);
              const late = daysUntil(p.dueDate) < 0;
              return (
                <li key={p.id}>
                  <Link href={`/projects/${p.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 px-5 py-3.5 hover:bg-secondary/50 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto_auto]">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="h-2.5 w-2.5 flex-none rounded-[3px]" style={{ background: p.color }} />
                      <span className="truncate text-sm font-medium">{p.name}</span>
                    </span>
                    <span className="order-last col-span-2 flex items-center gap-3 sm:order-none sm:col-span-1">
                      <Progress value={pct} color={p.color} />
                      <span className="w-9 text-end font-mono text-xs tabular text-muted-foreground">{pct}%</span>
                    </span>
                    <span className="hidden sm:block"><AvatarStack members={members.filter((m) => p.memberIds.includes(m.id))} max={3} /></span>
                    <span className={cn("text-end text-xs", late ? "font-medium text-destructive" : "text-muted-foreground")}>{dueLabel(p.dueDate)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card>
          <CardHeader title={t("home.activity")} />
          <ActivityFeed activity={activity} members={members} />
        </Card>
      </div>

      <Card>
        <CardHeader title={t("home.upcoming")} description={t("home.upcomingHint")} action={<Link href="/calendar" className="text-sm font-medium text-primary hover:underline">{t("nav.calendar")}</Link>} />
        {upcoming.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-muted-foreground">{t("home.nothingThisWeek")}</p>
        ) : (
          <ul className="divide-y">
            {upcoming.map((t) => {
              const p = projects.find((x) => x.id === t.projectId);
              return (
                <li key={t.id}>
                  <Link href={`/projects/${t.projectId}?task=${t.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-secondary/50">
                    <Avatar member={members.find((m) => m.id === t.assigneeId)} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{t.title}</span>
                      <span className="text-xs text-muted-foreground">{p?.name}</span>
                    </span>
                    <PriorityBadge priority={t.priority} />
                    <span className={cn("w-24 text-end text-xs", isOverdue(t) ? "font-medium text-destructive" : "text-muted-foreground")}>{dueLabel(t.dueDate!)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
