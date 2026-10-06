"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Plus } from "lucide-react";
import type { Member, Task, TaskStatus } from "@/lib/types";
import { STATUSES } from "@/lib/types";
import { useMe, useMoveTask, useTasks } from "@/lib/queries";
import { TaskCard } from "@/components/tasks/task-card";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

type Columns = Record<TaskStatus, Task[]>;

const group = (tasks: Task[]): Columns => {
  const cols: Columns = { todo: [], in_progress: [], review: [], done: [] };
  [...tasks].sort((a, b) => a.order - b.order).forEach((t) => cols[t.status].push(t));
  return cols;
};

function SortableTask({ task, assignee, onOpen }: { task: Task; assignee?: Member; onOpen: (id: string) => void }) {
  const { me, isAdmin } = useMe();
  const { data: all = [] } = useTasks();
  // Employees can only move their own tasks (the server refuses the rest).
  const canMove = isAdmin || task.assigneeId === me?.id;
  const blocked = task.status !== "done" && all.some((x) => task.blockedByIds.includes(x.id) && x.status !== "done");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id, disabled: !canMove });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      onClick={() => onOpen(task.id)}
      onKeyDown={(e) => {
        listeners?.onKeyDown?.(e);
        if (e.key === "Enter" && !isDragging) onOpen(task.id);
      }}
      aria-label={t("kanban.cardLabel", { title: task.title })}
      className={cn("rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring", canMove ? "cursor-grab touch-none active:cursor-grabbing" : "cursor-pointer")}
    >
      <TaskCard task={task} assignee={assignee} blocked={blocked} dragging={isDragging} />
    </li>
  );
}

function Column({
  status,
  tasks,
  members,
  onOpen,
  onAdd,
}: {
  status: (typeof STATUSES)[number];
  tasks: Task[];
  members: Member[];
  onOpen: (id: string) => void;
  onAdd: (status: TaskStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status.value });
  return (
    <section aria-label={status.label} className="flex w-[280px] flex-none flex-col rounded-2xl bg-secondary/60 p-2 lg:w-auto lg:flex-1">
      <header className="flex items-center gap-2 px-2 py-2">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: status.color }} />
        <h3 className="text-sm font-semibold">{status.label}</h3>
        <span className="rounded-md bg-surface px-1.5 text-xs font-medium tabular text-muted-foreground">{tasks.length}</span>
        <button onClick={() => onAdd(status.value)} aria-label={t("kanban.addTo", { status: status.label })} className="ms-auto grid h-7 w-7 place-items-center rounded-lg text-muted-foreground hover:bg-surface hover:text-foreground">
          <Plus className="h-4 w-4" />
        </button>
      </header>
      <SortableContext items={tasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className={cn("flex min-h-[120px] flex-1 flex-col gap-2 rounded-xl p-1 transition-colors", isOver && "bg-primary/5")}>
          {tasks.map((task) => (
            <SortableTask key={task.id} task={task} assignee={members.find((m) => m.id === task.assigneeId)} onOpen={onOpen} />
          ))}
          {tasks.length === 0 && (
            <li className="grid flex-1 place-items-center rounded-xl border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">{t("kanban.dropHere")}</li>
          )}
        </ul>
      </SortableContext>
    </section>
  );
}

export function KanbanBoard({
  tasks,
  members,
  onOpen,
  onAdd,
}: {
  tasks: Task[];
  members: Member[];
  onOpen: (id: string) => void;
  onAdd: (status: TaskStatus) => void;
}) {
  const [columns, setColumns] = useState<Columns>(() => group(tasks));
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
  const move = useMoveTask();
  const lastDrag = useRef(0);
  // A drop also fires a click on the card; ignore clicks right after dragging.
  const open = (id: string) => { if (Date.now() - lastDrag.current > 250) onOpen(id); };

  // Follow server data, except while the user is dragging.
  useEffect(() => {
    if (!activeId) setColumns(group(tasks));
  }, [tasks, activeId]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // Space picks up / drops; Enter is kept for opening the task.
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    })
  );

  const findColumn = (id: UniqueIdentifier): TaskStatus | undefined => {
    if (id in columns) return id as TaskStatus;
    return (Object.keys(columns) as TaskStatus[]).find((k) => columns[k].some((t) => t.id === id));
  };

  const activeTask = useMemo(
    () => (activeId ? Object.values(columns).flat().find((t) => t.id === activeId) : undefined),
    [activeId, columns]
  );

  const onDragStart = ({ active }: DragStartEvent) => setActiveId(active.id);

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const from = findColumn(active.id);
    const to = findColumn(over.id);
    if (!from || !to || from === to) return;
    setColumns((prev) => {
      const fromItems = [...prev[from]];
      const toItems = [...prev[to]];
      const idx = fromItems.findIndex((t) => t.id === active.id);
      if (idx < 0) return prev;
      const [item] = fromItems.splice(idx, 1);
      const overIdx = over.id in prev ? toItems.length : toItems.findIndex((t) => t.id === over.id);
      toItems.splice(overIdx < 0 ? toItems.length : overIdx, 0, { ...item, status: to });
      return { ...prev, [from]: fromItems, [to]: toItems };
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    lastDrag.current = Date.now();
    const col = findColumn(active.id);
    if (col && over) {
      const items = columns[col];
      const oldIndex = items.findIndex((t) => t.id === active.id);
      const newIndex = over.id in columns ? items.length - 1 : items.findIndex((t) => t.id === over.id);
      const next = newIndex >= 0 && oldIndex !== newIndex ? arrayMove(items, oldIndex, newIndex) : items;
      setColumns((prev) => ({ ...prev, [col]: next }));
      const at = next.findIndex((t) => t.id === active.id);
      move.mutate({ id: String(active.id), status: col, beforeId: next[at + 1]?.id ?? null });
    }
    setActiveId(null);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => { setActiveId(null); setColumns(group(tasks)); }}
    >
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
        {STATUSES.map((s) => (
          <Column key={s.value} status={s} tasks={columns[s.value]} members={members} onOpen={open} onAdd={onAdd} />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.2, 0, 0, 1)" }}>
        {activeTask ? <TaskCard task={activeTask} assignee={members.find((m) => m.id === activeTask.assigneeId)} overlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}
