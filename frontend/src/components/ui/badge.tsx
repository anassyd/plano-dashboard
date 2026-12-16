import { cn } from "@/lib/utils";
import { PRIORITIES, PROJECT_STATUSES, STATUSES, type Priority, type ProjectStatus, type TaskStatus } from "@/lib/types";

export function Badge({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium", className)} {...props} />;
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const p = PRIORITIES.find((x) => x.value === priority)!;
  return <Badge className={p.className}>{p.label}</Badge>;
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  const s = STATUSES.find((x) => x.value === status)!;
  return (
    <Badge className="bg-secondary text-foreground">
      <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
      {s.label}
    </Badge>
  );
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const s = PROJECT_STATUSES.find((x) => x.value === status)!;
  return <Badge className={s.className}>{s.label}</Badge>;
}
