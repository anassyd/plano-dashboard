"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { taskSchema, type TaskForm as TaskFormValues } from "@/lib/validations";
import { useLabels, useMe, useMembers, useProjects, useTasks } from "@/lib/queries";
import { PRIORITIES, RECURRENCES, STATUSES } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, selectClass } from "@/components/ui/form-field";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function TaskForm({
  taskId,
  defaults,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  /** The task being edited, so it isn't offered as its own blocker. */
  taskId?: string;
  defaults: Partial<TaskFormValues>;
  submitLabel: string;
  onSubmit: (values: TaskFormValues) => Promise<unknown> | void;
  onCancel: () => void;
}) {
  const { data: projects = [] } = useProjects();
  const { data: members = [] } = useMembers();
  const { me, isAdmin } = useMe();
  const { data: labels = [] } = useLabels();
  const { data: allTasks = [] } = useTasks();
  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: { title: "", description: "", projectId: "", status: "todo", priority: "medium", assigneeId: isAdmin ? "" : me?.id ?? "", dueDate: "", labelIds: [], blockedByIds: [], recurrence: "none", ...defaults },
  });

  const projectId = watch("projectId");
  const project = projects.find((p) => p.id === projectId);
  // Suggest the project's members first in the assignee list.
  const sortedMembers = [...members].sort((a, b) => Number(!!project?.memberIds.includes(b.id)) - Number(!!project?.memberIds.includes(a.id)));
  // Possible blockers: other tasks in the chosen project.
  const candidates = allTasks.filter((x) => x.projectId === projectId && x.id !== taskId);
  const submit = handleSubmit((v) => {
    const inProject = new Set(candidates.map((x) => x.id));
    return onSubmit({ ...v, blockedByIds: v.blockedByIds.filter((id) => inProject.has(id)) });
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <FormField id="title" label={t("taskForm.title")} error={errors.title?.message}>
        <Input id="title" autoFocus placeholder={t("taskForm.titlePlaceholder")} aria-invalid={!!errors.title} {...register("title")} />
      </FormField>
      <FormField id="description" label={t("taskForm.description")} error={errors.description?.message}>
        <Textarea id="description" rows={3} placeholder={t("taskForm.descriptionPlaceholder")} {...register("description")} />
      </FormField>
      <FormField id="projectId" label={t("taskForm.project")} error={errors.projectId?.message}>
        <select id="projectId" className={selectClass} aria-invalid={!!errors.projectId} {...register("projectId")}>
          <option value="">{t("taskForm.chooseProject")}</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <FormField id="status" label={t("taskForm.status")}>
          <select id="status" className={selectClass} {...register("status")}>
            {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </FormField>
        <FormField id="priority" label={t("taskForm.priority")}>
          <select id="priority" className={selectClass} {...register("priority")}>
            {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </FormField>
        <FormField id="assigneeId" label={t("taskForm.assignee")}>
          {/* Employees can only assign tasks to themselves, so that's their only choice.
              (Not `disabled`: react-hook-form drops disabled fields from the submitted values.) */}
          <select id="assigneeId" className={selectClass} {...register("assigneeId")}>
            {isAdmin && <option value="">{t("common.unassigned")}</option>}
            {(isAdmin ? sortedMembers : members.filter((m) => m.id === me?.id)).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </FormField>
        <FormField id="dueDate" label={t("taskForm.dueDate")}>
          <Input id="dueDate" type="date" {...register("dueDate")} />
        </FormField>
      </div>
      <FormField id="recurrence" label={t("taskForm.recurrence")} hint={t("taskForm.recurrenceHint")}>
        <select id="recurrence" className={selectClass} {...register("recurrence")}>
          {RECURRENCES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </FormField>
      {labels.length > 0 && (
        <Controller
          control={control}
          name="labelIds"
          render={({ field }) => (
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">{t("taskForm.labels")}</legend>
              <div className="flex flex-wrap gap-1.5">
                {labels.map((l) => {
                  const on = field.value.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => field.onChange(on ? field.value.filter((x) => x !== l.id) : [...field.value, l.id])}
                      className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition", on ? "border-transparent text-white" : "hover:bg-secondary")}
                      style={on ? { background: l.color } : undefined}
                    >
                      {!on && <span className="h-2 w-2 rounded-full" style={{ background: l.color }} />}
                      {l.name}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}
        />
      )}
      {projectId && (
        <Controller
          control={control}
          name="blockedByIds"
          render={({ field }) => (
            <fieldset>
              <legend className="mb-1 text-sm font-medium">{t("taskForm.blockedBy")}</legend>
              <p className="mb-1.5 text-xs text-muted-foreground">{t("taskForm.blockedByHint")}</p>
              {candidates.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t("taskForm.noOtherTasks")}</p>
              ) : (
                <ul className="max-h-36 space-y-0.5 overflow-y-auto rounded-lg border p-1.5">
                  {candidates.map((x) => (
                    <li key={x.id}>
                      <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-secondary">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[hsl(var(--primary))]"
                          checked={field.value.includes(x.id)}
                          onChange={(e) => field.onChange(e.target.checked ? [...field.value, x.id] : field.value.filter((id) => id !== x.id))}
                        />
                        <span className={cn("truncate", x.status === "done" && "text-muted-foreground line-through")}><bdi>{x.title}</bdi></span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </fieldset>
          )}
        />
      )}
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>{t("common.cancel")}</Button>
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? t("common.saving") : submitLabel}</Button>
      </div>
    </form>
  );
}

/** Converts form values ("" for empty) into API input (null for empty). */
export const toTaskInput = (v: TaskFormValues) => ({
  title: v.title,
  description: v.description,
  projectId: v.projectId,
  status: v.status,
  priority: v.priority,
  assigneeId: v.assigneeId || null,
  dueDate: v.dueDate || null,
  labelIds: v.labelIds,
  blockedByIds: v.blockedByIds,
  recurrence: v.recurrence,
});
