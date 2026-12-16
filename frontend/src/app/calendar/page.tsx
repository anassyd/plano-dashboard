"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, isSameDay, isSameMonth, isToday, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { ChevronLeft, ChevronRight, Flag } from "lucide-react";
import { useMembers, useProjects, useTasks } from "@/lib/queries";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { PriorityBadge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, fmt, isOverdue } from "@/lib/utils";
import { isRTL, t, tn } from "@/lib/i18n";

const WEEK_START = 6; // Saturday

export default function CalendarPage() {
  const { data: tasks, isLoading } = useTasks();
  const { data: projects = [] } = useProjects();
  const { data: members = [] } = useMembers();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState(() => new Date());
  const [dir, setDir] = useState(0);
  const slide = isRTL() ? -40 : 40; // later months come from the end side

  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: WEEK_START }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: WEEK_START }),
  });
  const weekdays = days.slice(0, 7).map((d) => fmt(d, "EEE"));

  const tasksOn = (day: Date) => (tasks ?? []).filter((t) => t.dueDate && isSameDay(parseISO(t.dueDate), day));
  const deadlinesOn = (day: Date) => projects.filter((p) => isSameDay(parseISO(p.dueDate), day));
  const shift = (n: number) => { setDir(n); setMonth((m) => addMonths(m, n)); };

  const dayTasks = tasksOn(selected);
  const dayDeadlines = deadlinesOn(selected);

  return (
    <>
      <PageHeader title={t("cal.title")} description={t("cal.description")} />
      {isLoading ? (
        <Skeleton className="h-[600px]" />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
          <div className="overflow-hidden rounded-xl border bg-surface">
            <div className="flex items-center gap-2 border-b px-4 py-3">
              <h2 className="flex-1 text-lg font-semibold">{fmt(month, "MMMM yyyy")}</h2>
              <Button variant="outline" size="sm" className="h-9" onClick={() => { setDir(0); setMonth(startOfMonth(new Date())); setSelected(new Date()); }}>{t("cal.today")}</Button>
              <Button variant="outline" size="icon" onClick={() => shift(-1)} aria-label={t("cal.prev")}><ChevronLeft className="rtl:rotate-180" /></Button>
              <Button variant="outline" size="icon" onClick={() => shift(1)} aria-label={t("cal.next")}><ChevronRight className="rtl:rotate-180" /></Button>
            </div>
            <div className="grid grid-cols-7 border-b bg-secondary/40 text-center text-xs font-medium text-muted-foreground">
              {weekdays.map((d) => <div key={d} className="py-2">{d}</div>)}
            </div>
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.div
                key={month.toISOString()}
                custom={dir}
                initial={{ opacity: 0, x: dir * slide }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: dir * -slide }}
                transition={{ duration: 0.2 }}
                className="grid grid-cols-7"
              >
                {days.map((day) => {
                  const dt = tasksOn(day);
                  const dd = deadlinesOn(day);
                  const isSel = isSameDay(day, selected);
                  return (
                    <button
                      key={day.toISOString()}
                      onClick={() => setSelected(day)}
                      aria-pressed={isSel}
                      aria-label={`${fmt(day, "EEEE, MMMM d")}: ${tn("n.dayTasks", dt.length)}${dd.length ? `${isRTL() ? "،" : ","} ${tn("n.deadlines", dd.length)}` : ""}`}
                      className={cn(
                        "flex min-h-[92px] flex-col gap-1 border-b border-e p-1.5 text-start transition-colors sm:min-h-[112px] sm:p-2",
                        !isSameMonth(day, month) && "bg-secondary/30 text-muted-foreground",
                        isSel ? "bg-accent/60" : "hover:bg-secondary/50"
                      )}
                    >
                      <span className={cn("grid h-6 w-6 place-items-center rounded-full text-xs font-medium", isToday(day) && "bg-primary text-primary-foreground")}>
                        {fmt(day, "d")}
                      </span>
                      {dd.map((p) => (
                        <span key={p.id} className="hidden items-center gap-1 truncate rounded px-1.5 py-0.5 text-[11px] font-semibold text-white sm:flex" style={{ background: p.color }}>
                          <Flag className="h-3 w-3 flex-none" /> {p.name}
                        </span>
                      ))}
                      {dt.slice(0, 2).map((t) => {
                        const p = projects.find((x) => x.id === t.projectId);
                        return (
                          <span key={t.id} className={cn("hidden truncate rounded border-s-2 bg-secondary px-1.5 py-0.5 text-[11px] sm:block", t.status === "done" && "line-through opacity-60", isOverdue(t) && "text-destructive")} style={{ borderColor: p?.color }}>
                            {t.title}
                          </span>
                        );
                      })}
                      {dt.length > 2 && <span className="hidden px-1.5 text-[11px] text-muted-foreground sm:block">{t("cal.more", { n: dt.length - 2 })}</span>}
                      {(dt.length > 0 || dd.length > 0) && (
                        <span className="mt-auto flex gap-0.5 sm:hidden">
                          {[...dd.map((p) => p.color), ...dt.map((t) => projects.find((p) => p.id === t.projectId)?.color)].slice(0, 4).map((c, i) => (
                            <span key={i} className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />
                          ))}
                        </span>
                      )}
                    </button>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>

          <aside className="h-fit rounded-xl border bg-surface">
            <div className="border-b px-5 py-4">
              <p className="text-sm text-muted-foreground">{fmt(selected, "EEEE")}</p>
              <h2 className="text-lg font-semibold">{fmt(selected, "MMMM d, yyyy")}</h2>
            </div>
            <div className="space-y-2 p-3">
              {dayDeadlines.map((p) => (
                <Link key={p.id} href={`/projects/${p.id}`} className="flex items-center gap-3 rounded-lg p-2.5 hover:bg-secondary">
                  <span className="grid h-8 w-8 place-items-center rounded-lg text-white" style={{ background: p.color }}><Flag className="h-4 w-4" /></span>
                  <span className="text-sm"><span className="block font-medium">{p.name}</span><span className="text-xs text-muted-foreground">{t("cal.deadline")}</span></span>
                </Link>
              ))}
              {dayTasks.map((t) => (
                <Link key={t.id} href={`/projects/${t.projectId}?task=${t.id}`} className="flex items-center gap-3 rounded-lg p-2.5 hover:bg-secondary">
                  <Avatar member={members.find((m) => m.id === t.assigneeId)} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-sm font-medium", t.status === "done" && "line-through opacity-60")}>{t.title}</span>
                    <span className="text-xs text-muted-foreground">{projects.find((p) => p.id === t.projectId)?.name}</span>
                  </span>
                  <PriorityBadge priority={t.priority} />
                </Link>
              ))}
              {dayTasks.length === 0 && dayDeadlines.length === 0 && <p className="px-2 py-6 text-center text-sm text-muted-foreground">{t("cal.nothing")}</p>}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
