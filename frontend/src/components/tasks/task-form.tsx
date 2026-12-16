"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { taskSchema, type TaskForm as TaskFormValues } from "@/lib/validations";
import { useMembers, useProjects } from "@/lib/queries";
import { PRIORITIES, STATUSES } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, selectClass } from "@/components/ui/form-field";
import { t } from "@/lib/i18n";

export function TaskForm({
  defaults,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  defaults: Partial<TaskFormValues>;
  submitLabel: string;
  onSubmit: (values: TaskFormValues) => Promise<unknown> | void;
  onCancel: () => void;
}) {
  const { data: projects = [] } = useProjects();
  const { data: members = [] } = useMembers();
  const {
    register,
    handleSubmit,
    watch,
    getValues,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: { title: "", description: "", projectId: "", status: "todo", priority: "medium", assigneeId: "", dueDate: "", ...defaults },
  });

  const projectId = watch("projectId");
  const project = projects.find((p) => p.id === projectId);
  // Only the project's members can be assigned: anyone else can't see the project, so they wouldn't see the task.
  const assignable = project ? members.filter((m) => project.memberIds.includes(m.id)) : [];

  // Switching to a project the assignee isn't in leaves the task unassigned.
  useEffect(() => {
    const current = getValues("assigneeId");
    if (current && project && !project.memberIds.includes(current)) setValue("assigneeId", "", { shouldDirty: true });
  }, [project, getValues, setValue]);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <FormField id="title" label={t("tasks.titleLabel")} error={errors.title?.message}>
        <Input id="title" autoFocus placeholder={t("tasks.titlePlaceholder")} aria-invalid={!!errors.title} {...register("title")} />
      </FormField>
      <FormField id="description" label={t("tasks.descriptionLabel")} error={errors.description?.message}>
        <Textarea id="description" rows={3} placeholder={t("tasks.descriptionPlaceholder")} {...register("description")} />
      </FormField>
      <FormField id="projectId" label={t("tasks.project")} error={errors.projectId?.message}>
        <select id="projectId" className={selectClass} aria-invalid={!!errors.projectId} {...register("projectId")}>
          <option value="">{t("tasks.chooseProject")}</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <FormField id="status" label={t("tasks.status")}>
          <select id="status" className={selectClass} {...register("status")}>
            {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </FormField>
        <FormField id="priority" label={t("tasks.priority")}>
          <select id="priority" className={selectClass} {...register("priority")}>
            {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </FormField>
        <FormField id="assigneeId" label={t("tasks.assignee")}>
          <select id="assigneeId" className={selectClass} {...register("assigneeId")}>
            <option value="">{project ? t("common.unassigned") : t("tasks.chooseProjectFirst")}</option>
            {assignable.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </FormField>
        <FormField id="dueDate" label={t("tasks.dueDate")}>
          <Input id="dueDate" type="date" {...register("dueDate")} />
        </FormField>
      </div>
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
});
