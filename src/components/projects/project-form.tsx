"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addDays, format } from "date-fns";
import { Check } from "lucide-react";
import { projectSchema, type ProjectForm as ProjectFormValues } from "@/lib/validations";
import { PROJECT_COLORS, PROJECT_STATUSES } from "@/lib/types";
import { useMe, useMembers } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar } from "@/components/ui/avatar";
import { FormField, selectClass } from "@/components/ui/form-field";
import { cn } from "@/lib/utils";
import { t, tr } from "@/lib/i18n";

export function ProjectForm({
  defaults,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  defaults?: Partial<ProjectFormValues>;
  submitLabel: string;
  onSubmit: (v: ProjectFormValues) => Promise<unknown>;
  onCancel: () => void;
}) {
  const { data: members = [] } = useMembers();
  const { me } = useMe();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: "",
      description: "",
      color: PROJECT_COLORS[0],
      status: "planning",
      startDate: format(new Date(), "yyyy-MM-dd"),
      dueDate: format(addDays(new Date(), 30), "yyyy-MM-dd"),
      memberIds: me ? [me.id] : [],
      ...defaults,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <FormField id="name" label={t("projectForm.name")} error={errors.name?.message}>
        <Input id="name" autoFocus aria-invalid={!!errors.name} {...register("name")} />
      </FormField>
      <FormField id="description" label={t("projectForm.description")} error={errors.description?.message}>
        <Textarea id="description" rows={3} placeholder={t("projectForm.descriptionPlaceholder")} {...register("description")} />
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <FormField id="startDate" label={t("projectForm.startDate")} error={errors.startDate?.message}>
          <Input id="startDate" type="date" {...register("startDate")} />
        </FormField>
        <FormField id="dueDate" label={t("projectForm.dueDate")} error={errors.dueDate?.message}>
          <Input id="dueDate" type="date" aria-invalid={!!errors.dueDate} {...register("dueDate")} />
        </FormField>
      </div>
      <FormField id="status" label={t("projectForm.status")}>
        <select id="status" className={selectClass} {...register("status")}>
          {PROJECT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </FormField>
      <Controller
        control={control}
        name="color"
        render={({ field }) => (
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">{t("projectForm.colour")}</legend>
            <div className="flex flex-wrap gap-2">
              {PROJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => field.onChange(c)}
                  aria-label={t("projectForm.colourOption", { c })}
                  aria-pressed={field.value === c}
                  className={cn("grid h-8 w-8 place-items-center rounded-lg ring-offset-2 ring-offset-surface transition", field.value === c && "ring-2 ring-foreground")}
                  style={{ background: c }}
                >
                  {field.value === c && <Check className="h-4 w-4 text-white" />}
                </button>
              ))}
            </div>
          </fieldset>
        )}
      />
      <Controller
        control={control}
        name="memberIds"
        render={({ field }) => (
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">{t("projectForm.members")}</legend>
            <div className="grid grid-cols-2 gap-1.5">
              {members.map((m) => {
                const on = field.value.includes(m.id);
                return (
                  <label key={m.id} className={cn("flex cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-2 text-sm transition", on ? "border-primary bg-accent" : "hover:bg-secondary")}>
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={on}
                      onChange={() => field.onChange(on ? field.value.filter((x) => x !== m.id) : [...field.value, m.id])}
                    />
                    <Avatar member={m} size="xs" />
                    <span className="truncate">{m.name}</span>
                  </label>
                );
              })}
            </div>
            {errors.memberIds && <p role="alert" className="mt-1.5 text-xs text-destructive">{tr(errors.memberIds.message)}</p>}
          </fieldset>
        )}
      />
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>{t("common.cancel")}</Button>
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? t("common.saving") : submitLabel}</Button>
      </div>
    </form>
  );
}
