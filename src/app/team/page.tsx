"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Mail, Plus, Trash2 } from "lucide-react";
import { attempt, useCreateMember, useMe, useMembers, useProjects, useRemoveMember, useResetPassword, useSetAccess, useTasks } from "@/lib/queries";
import { memberSchema, type MemberForm } from "@/lib/validations";
import { ACCESS_LEVELS, PROJECT_COLORS, type Access } from "@/lib/types";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { AccessBadge } from "@/components/ui/badge";
import { FormField, selectClass } from "@/components/ui/form-field";
import { cn, isOverdue } from "@/lib/utils";
import { t } from "@/lib/i18n";

const CAPACITY = 6; // open tasks per person considered a full load

function TeamView() {
  const { data: members, isLoading } = useMembers();
  const { data: tasks = [] } = useTasks();
  const { data: projects = [] } = useProjects();
  const remove = useRemoveMember();
  const resetPassword = useResetPassword();
  const create = useCreateMember();
  const setAccess = useSetAccess();
  const { me, isAdmin } = useMe();
  const highlight = useSearchParams().get("member");
  const [open, setOpen] = useState(false);

  const form = useForm<MemberForm>({ resolver: zodResolver(memberSchema), defaultValues: { name: "", email: "", role: "", color: PROJECT_COLORS[1], access: "employee", password: "" } });

  return (
    <>
      <PageHeader title={t("team.title")} description={t(isAdmin ? "team.descriptionAdmin" : "team.descriptionEmployee")}
        actions={isAdmin && <Button onClick={() => setOpen(true)}><Plus /> {t("team.add")}</Button>} />
      {isLoading || !members ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-52" />)}</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {members.map((m, i) => {
            const mine = tasks.filter((task) => task.assigneeId === m.id);
            const openTasks = mine.filter((task) => task.status !== "done");
            const done = mine.length - openTasks.length;
            const late = mine.filter(isOverdue).length;
            const load = Math.min(100, Math.round((openTasks.length / CAPACITY) * 100));
            const theirProjects = projects.filter((p) => p.memberIds.includes(m.id));
            return (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className={cn("rounded-xl border bg-surface p-5", highlight === m.id && "ring-2 ring-primary")}
              >
                <div className="flex items-start gap-3">
                  <Avatar member={m} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{m.name} {m.id === me?.id && <span className="text-xs font-normal text-muted-foreground">{t("common.you")}</span>}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm text-muted-foreground">{m.role}</p>
                      <AccessBadge access={m.access} />
                    </div>
                    <a href={`mailto:${m.email}`} className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"><Mail className="h-3 w-3" />{m.email}</a>
                  </div>
                  {isAdmin && m.id !== me?.id && (
                    <div className="flex">
                      <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label={t("team.resetPasswordFor", { name: m.name })} title={t("team.resetPassword")}
                        onClick={() => {
                          const password = prompt(t("team.newPasswordPrompt", { name: m.name }));
                          if (password === null) return;
                          if (password.length < 6) return alert(t("v.min6"));
                          resetPassword.mutate({ id: m.id, password });
                        }}>
                        <KeyRound />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" aria-label={t("team.remove", { name: m.name })}
                        onClick={() => confirm(t("team.confirmRemove", { name: m.name })) && remove.mutate(m.id)}>
                        <Trash2 />
                      </Button>
                    </div>
                  )}
                </div>
                <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
                  {([["team.open", openTasks.length], ["team.done", done], ["team.late", late]] as const).map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-secondary py-2">
                      <dd className={cn("font-mono text-lg font-semibold tabular", k === "team.late" && v > 0 && "text-destructive")}>{v}</dd>
                      <dt className="text-xs text-muted-foreground">{t(k)}</dt>
                    </div>
                  ))}
                </dl>
                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-xs"><span className="text-muted-foreground">{t("team.workload")}</span><span className="font-mono tabular">{load}%</span></div>
                  <Progress value={load} color={load >= 100 ? "hsl(var(--destructive))" : load >= 70 ? "hsl(var(--status-review))" : undefined} />
                </div>
                {isAdmin && m.id !== me?.id && (
                  <label className="mt-4 flex items-center justify-between gap-3 text-xs">
                    <span className="text-muted-foreground">{t("team.access")}</span>
                    <select
                      className={cn(selectClass, "h-8 w-36 text-xs")}
                      value={m.access}
                      disabled={setAccess.isPending}
                      onChange={(e) => setAccess.mutate({ id: m.id, access: e.target.value as Access })}
                    >
                      {ACCESS_LEVELS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                    </select>
                  </label>
                )}
                {theirProjects.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {theirProjects.map((p) => (
                      <span key={p.id} className="inline-flex items-center gap-1.5 rounded-md bg-secondary px-2 py-0.5 text-xs"><span className="h-2 w-2 rounded-[2px]" style={{ background: p.color }} />{p.name}</span>
                    ))}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title={t("team.addTitle")}>
        <form
          noValidate
          className="space-y-4"
          onSubmit={form.handleSubmit(async (v) => {
            if (!(await attempt(create.mutateAsync(v))).ok) return;
            form.reset();
            setOpen(false);
          })}
        >
          <FormField id="m-name" label={t("team.fullName")} error={form.formState.errors.name?.message}>
            <Input id="m-name" autoFocus {...form.register("name")} />
          </FormField>
          <FormField id="m-email" label={t("team.email")} hint={t("team.emailHint")} error={form.formState.errors.email?.message}>
            <Input id="m-email" type="email" {...form.register("email")} />
          </FormField>
          <FormField id="m-role" label={t("team.role")} error={form.formState.errors.role?.message}>
            <Input id="m-role" placeholder={t("team.rolePlaceholder")} {...form.register("role")} />
          </FormField>
          <FormField id="m-password" label={t("team.password")} hint={t("team.passwordHint")} error={form.formState.errors.password?.message}>
            <Input id="m-password" type="text" autoComplete="new-password" {...form.register("password")} />
          </FormField>
          <FormField id="m-access" label={t("team.access")} hint={ACCESS_LEVELS.find((a) => a.value === form.watch("access"))?.description}>
            <select id="m-access" className={selectClass} {...form.register("access")}>
              {ACCESS_LEVELS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
            </select>
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>{t("team.add")}</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export default function TeamPage() {
  return (
    <Suspense>
      <TeamView />
    </Suspense>
  );
}
