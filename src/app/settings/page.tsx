"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Languages, Moon, Plus, RotateCcw, Sun, X } from "lucide-react";
import { attempt, useChangePassword, useCreateLabel, useDeleteLabel, useDemo, useLabels, useMe, useResetDemo, useUpdateMember } from "@/lib/queries";
import { passwordSchema, profileSchema, type PasswordForm, type ProfileForm } from "@/lib/validations";
import { PROJECT_COLORS } from "@/lib/types";
import { useUI } from "@/store/ui";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar } from "@/components/ui/avatar";
import { AccessBadge } from "@/components/ui/badge";
import { FormField } from "@/components/ui/form-field";
import { cn } from "@/lib/utils";
import { LOCALES, t } from "@/lib/i18n";

function ChangePassword() {
  const change = useChangePassword();
  const form = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema), defaultValues: { current: "", next: "", confirm: "" } });
  const { errors } = form.formState;

  return (
    <Card>
      <CardHeader title={t("settings.password")} description={t("settings.passwordHint")} />
      <form
        className="space-y-4 px-5 pb-5"
        noValidate
        onSubmit={form.handleSubmit(async (v) => {
          if ((await attempt(change.mutateAsync({ current: v.current, next: v.next }))).ok) form.reset();
        })}
      >
        <FormField id="pw-current" label={t("settings.currentPassword")} error={errors.current?.message}>
          <Input id="pw-current" type="password" autoComplete="current-password" {...form.register("current")} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="pw-next" label={t("settings.newPassword")} error={errors.next?.message}>
            <Input id="pw-next" type="password" autoComplete="new-password" {...form.register("next")} />
          </FormField>
          <FormField id="pw-confirm" label={t("settings.confirmPassword")} error={errors.confirm?.message}>
            <Input id="pw-confirm" type="password" autoComplete="new-password" {...form.register("confirm")} />
          </FormField>
        </div>
        <Button type="submit" disabled={change.isPending}>{t("settings.changePassword")}</Button>
      </form>
    </Card>
  );
}

const LABEL_COLORS = ["#DC2626", "#D97706", "#16A34A", "#0891B2", "#2563EB", "#7C3AED", "#DB2777", "#475569"];

/** Admins manage the shared list of labels. */
function LabelsCard() {
  const { data: labels = [] } = useLabels();
  const create = useCreateLabel();
  const remove = useDeleteLabel();
  const [name, setName] = useState("");
  const [color, setColor] = useState(LABEL_COLORS[0]);

  return (
    <Card>
      <CardHeader title={t("settings.labels")} description={t("settings.labelsHint")} />
      <div className="space-y-4 px-5 pb-5">
        <div className="flex flex-wrap gap-2">
          {labels.map((l) => (
            <span key={l.id} className="inline-flex items-center gap-1 rounded-full py-1 pe-1 ps-3 text-xs font-medium text-white" style={{ background: l.color }}>
              {l.name}
              <button
                onClick={() => confirm(t("settings.confirmDeleteLabel", { name: l.name })) && remove.mutate(l.id)}
                aria-label={t("settings.deleteLabel", { name: l.name })}
                className="grid h-5 w-5 place-items-center rounded-full hover:bg-black/20"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            if ((await attempt(create.mutateAsync({ name: name.trim(), color }))).ok) setName("");
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder={t("settings.labelName")} aria-label={t("settings.labelName")} className="h-9 w-48" />
          <div className="flex gap-1" role="radiogroup" aria-label={t("projectForm.colour")}>
            {LABEL_COLORS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={t("projectForm.colourOption", { c })} onClick={() => setColor(c)}
                className={cn("h-6 w-6 rounded-full ring-offset-2 ring-offset-surface", color === c && "ring-2 ring-foreground")} style={{ background: c }} />
            ))}
          </div>
          <Button type="submit" size="sm" className="h-9" disabled={!name.trim() || create.isPending}><Plus /> {t("settings.addLabel")}</Button>
        </form>
      </div>
    </Card>
  );
}

export default function SettingsPage() {
  const { me, isAdmin } = useMe();
  const { data: demo } = useDemo();
  const update = useUpdateMember();
  const reset = useResetDemo();
  const theme = useUI((s) => s.theme);
  const toggleTheme = useUI((s) => s.toggleTheme);
  const locale = useUI((s) => s.locale);
  const setLocale = useUI((s) => s.setLocale);

  const form = useForm<ProfileForm>({ resolver: zodResolver(profileSchema), defaultValues: { name: "", email: "", role: "", color: PROJECT_COLORS[0] } });
  useEffect(() => {
    if (me) form.reset({ name: me.name, email: me.email, role: me.role, color: me.color });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id]);
  const color = form.watch("color");
  const name = form.watch("name");

  return (
    <div className="max-w-3xl">
      <PageHeader title={t("settings.title")} description={t("settings.description")} />
      <div className="space-y-6">
        <Card>
          <CardHeader title={t("settings.profile")} description={t("settings.profileHint")} action={me && <AccessBadge access={me.access} />} />
          <form className="space-y-4 px-5 pb-5" noValidate onSubmit={form.handleSubmit((v) => me && update.mutate({ id: me.id, patch: v }))}>
            <div className="flex items-center gap-4">
              <Avatar member={{ name: name || "?", color }} size="lg" />
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("settings.avatarColour")}>
                {PROJECT_COLORS.map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={t("projectForm.colourOption", { c })} onClick={() => form.setValue("color", c, { shouldDirty: true })}
                    className={cn("grid h-7 w-7 place-items-center rounded-full ring-offset-2 ring-offset-surface", color === c && "ring-2 ring-foreground")} style={{ background: c }}>
                    {color === c && <Check className="h-3.5 w-3.5 text-white" />}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="s-name" label={t("settings.fullName")} error={form.formState.errors.name?.message}><Input id="s-name" {...form.register("name")} /></FormField>
              <FormField id="s-role" label={t("settings.role")} error={form.formState.errors.role?.message}><Input id="s-role" {...form.register("role")} /></FormField>
            </div>
            <FormField id="s-email" label={t("settings.email")} error={form.formState.errors.email?.message}><Input id="s-email" type="email" {...form.register("email")} /></FormField>
            <Button type="submit" disabled={!form.formState.isDirty || update.isPending}>{t("settings.saveProfile")}</Button>
          </form>
        </Card>

        <ChangePassword />

        {isAdmin && <LabelsCard />}

        <Card>
          <CardHeader title={t("settings.appearance")} />
          <div className="grid grid-cols-2 gap-3 px-5 pb-5">
            {(["light", "dark"] as const).map((mode) => (
              <button key={mode} onClick={() => theme !== mode && toggleTheme()} aria-pressed={theme === mode}
                className={cn("flex items-center gap-3 rounded-xl border-2 p-4 text-start transition", theme === mode ? "border-primary bg-accent" : "hover:bg-secondary")}>
                {mode === "light" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                <span className="font-medium">{t(mode === "light" ? "settings.light" : "settings.dark")}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title={t("settings.language")} description={t("settings.languageHint")} />
          <div className="grid grid-cols-2 gap-3 px-5 pb-5">
            {LOCALES.map((l) => (
              <button key={l.value} lang={l.value} onClick={() => locale !== l.value && setLocale(l.value)} aria-pressed={locale === l.value}
                className={cn("flex items-center gap-3 rounded-xl border-2 p-4 text-start transition", locale === l.value ? "border-primary bg-accent" : "hover:bg-secondary")}>
                <Languages className="h-5 w-5" />
                <span className="font-medium">{l.label}</span>
              </button>
            ))}
          </div>
        </Card>

        {isAdmin && demo?.enabled && <Card>
          <CardHeader title={t("settings.demo")} description={t("settings.demoHint")} />
          <div className="px-5 pb-5">
            <Button variant="outline" onClick={() => confirm(t("settings.confirmRestore")) && reset.mutate()}>
              <RotateCcw /> {t("settings.restore")}
            </Button>
          </div>
        </Card>}

        <p className="text-center text-xs text-muted-foreground">{t("settings.shortcuts")} <kbd className="rounded border px-1 font-mono">Ctrl K</kbd> {t("settings.shortcutSearch")} · <kbd className="rounded border px-1 font-mono">N</kbd> {t("settings.shortcutNewTask")}</p>
      </div>
    </div>
  );
}
