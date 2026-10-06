"use client";

import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { eachWeekOfInterval, endOfWeek, isWithinInterval, parseISO, subWeeks } from "date-fns";
import type { Task } from "@/lib/types";
import { STATUSES } from "@/lib/types";
import { fmt, t, useLocale } from "@/lib/i18n";

const tooltipStyle = {
  background: "hsl(var(--surface))",
  border: "1px solid hsl(var(--border))",
  borderRadius: 10,
  fontSize: 12,
  color: "hsl(var(--foreground))",
};

/** Tasks created vs completed per week, last 8 weeks. */
export function ThroughputChart({ tasks }: { tasks: Task[] }) {
  const rtl = useLocale() === "ar";
  const weeks = eachWeekOfInterval({ start: subWeeks(new Date(), 7), end: new Date() }, { weekStartsOn: 6 });
  const data = weeks.map((start) => {
    const range = { start, end: endOfWeek(start, { weekStartsOn: 6 }) };
    return {
      week: fmt(start, "short"),
      completed: tasks.filter((task) => task.completedAt && isWithinInterval(parseISO(task.completedAt), range)).length,
      created: tasks.filter((task) => isWithinInterval(parseISO(task.createdAt), range)).length,
    };
  });

  return (
    <div className="h-64" role="img" aria-label={t("chart.throughputLabel")}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={rtl ? { top: 8, right: -24, left: 8, bottom: 0 } : { top: 8, right: 8, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id="fillDone" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
              <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
          <XAxis dataKey="week" reversed={rtl} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
          <YAxis allowDecimals={false} orientation={rtl ? "right" : "left"} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: "hsl(var(--border))" }} />
          <Area type="monotone" dataKey="created" name={t("chart.created")} stroke="hsl(var(--status-progress))" strokeWidth={2} strokeDasharray="4 4" fill="none" />
          <Area type="monotone" dataKey="completed" name={t("chart.completed")} stroke="hsl(var(--primary))" strokeWidth={2.5} fill="url(#fillDone)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StatusDonut({ tasks }: { tasks: Task[] }) {
  const data = STATUSES.map((s) => ({ name: s.label, value: tasks.filter((task) => task.status === s.value).length, color: s.color }));
  const open = tasks.filter((task) => task.status !== "done").length;
  return (
    <div className="flex items-center gap-6">
      <div className="relative h-40 w-40 flex-none" role="img" aria-label={t("chart.donutLabel", { open, total: tasks.length })}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" innerRadius={52} outerRadius={72} paddingAngle={2} stroke="none">
              {data.map((d) => <Cell key={d.name} fill={d.color} />)}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="font-mono text-2xl font-semibold tabular">{open}</p>
            <p className="text-xs text-muted-foreground">{t("chart.open")}</p>
          </div>
        </div>
      </div>
      <ul className="flex-1 space-y-2 text-sm">
        {data.map((d) => (
          <li key={d.name} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
            <span className="flex-1 text-muted-foreground">{d.name}</span>
            <span className="font-mono font-medium tabular">{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
