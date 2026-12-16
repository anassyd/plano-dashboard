"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Moon, RotateCcw, Sun } from "lucide-react";
import { t, t as tr } from "@/lib/i18n";
import { useMe, useResetDemo, useUpdateMember } from "@/lib/queries";
import { memberSchema, type MemberForm } from "@/lib/validations";
import { PROJECT_COLORS } from "@/lib/types";
import { useUI } from "@/store/ui";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar } from "@/components/ui/avatar";
import { FormField } from "@/components/ui/form-field";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const { data: me } = useMe();
  const update = useUpdateMember();
  const reset = useResetDemo();
  const theme = useUI((s) => s.theme);
  const toggleTheme = useUI((s) => s.toggleTheme);
  const lang = useUI((s) => s.lang);
  const setLang = useUI((s) => s.setLang);

  const form = useForm<MemberForm>({ resolver: zodResolver(memberSchema), defaultValues: { name: "", email: "", role: "", color: PROJECT_COLORS[0] } });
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
          <CardHeader title={t("settings.profile")} description={t("settings.profileHint")} />
          <form className="space-y-4 px-5 pb-5" noValidate onSubmit={form.handleSubmit((v) => me && update.mutate({ id: me.id, patch: v }))}>
            <div className="flex items-center gap-4">
              <Avatar member={{ name: name || "?", color }} size="lg" />
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("settings.avatarColour")}>
                {PROJECT_COLORS.map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={t("projects.colourN", { c })} onClick={() => form.setValue("color", c, { shouldDirty: true })}
                    className={cn("grid h-7 w-7 place-items-center rounded-full ring-offset-2 ring-offset-surface", color === c && "ring-2 ring-foreground")} style={{ background: c }}>
                    {color === c && <Check className="h-3.5 w-3.5 text-white" />}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="s-name" label={t("auth.fullName")} error={form.formState.errors.name?.message}><Input id="s-name" {...form.register("name")} /></FormField>
              <FormField id="s-role" label={t("team.role")} error={form.formState.errors.role?.message}><Input id="s-role" {...form.register("role")} /></FormField>
            </div>
            <FormField id="s-email" label={t("auth.email")} error={form.formState.errors.email?.message}><Input id="s-email" dir="ltr" type="email" {...form.register("email")} /></FormField>
            <Button type="submit" disabled={!form.formState.isDirty || update.isPending}>{t("settings.saveProfile")}</Button>
          </form>
        </Card>

        <Card>
          <CardHeader title={t("settings.appearance")} />
          <div className="grid grid-cols-2 gap-3 px-5 pb-5">
            {(["light", "dark"] as const).map((t) => (
              <button key={t} onClick={() => theme !== t && toggleTheme()} aria-pressed={theme === t}
                className={cn("flex items-center gap-3 rounded-xl border-2 p-4 text-start transition", theme === t ? "border-primary bg-accent" : "hover:bg-secondary")}>
                {t === "light" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                <span className="font-medium">{t === "light" ? tr("settings.light") : tr("settings.dark")}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title={tr("settings.language")} description={tr("settings.languageHint")} />
          <div className="grid grid-cols-2 gap-3 px-5 pb-5">
            {([["en", "English"], ["ar", "العربية"]] as const).map(([code, name]) => (
              <button key={code} onClick={() => setLang(code)} aria-pressed={lang === code} lang={code}
                className={cn("flex items-center gap-3 rounded-xl border-2 p-4 text-start transition", lang === code ? "border-primary bg-accent" : "hover:bg-secondary")}>
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-secondary font-mono text-xs font-bold">{code.toUpperCase()}</span>
                <span className="font-medium">{name}</span>
              </button>
            ))}
          </div>
        </Card>

        {me?.isAdmin && (
          <Card>
            <CardHeader title={tr("settings.demo")} description={tr("settings.demoHint")} />
            <div className="px-5 pb-5">
              <Button variant="outline" onClick={() => confirm(tr("settings.demoConfirm")) && reset.mutate()}>
                <RotateCcw /> {tr("settings.restore")}
              </Button>
            </div>
          </Card>
        )}

        <p className="text-center text-xs text-muted-foreground">{tr("settings.shortcuts")} <kbd dir="ltr" className="rounded border px-1 font-mono">Ctrl K</kbd> {tr("settings.shortcutSearch")} · <kbd className="rounded border px-1 font-mono">N</kbd> {tr("settings.shortcutNew")}</p>
      </div>
    </div>
  );
}
