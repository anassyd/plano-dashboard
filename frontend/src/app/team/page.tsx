"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, Plus, ShieldCheck, ShieldOff, Trash2 } from "lucide-react";
import { useCreateMember, useMe, useMembers, useProjects, useRemoveMember, useSetAdmin, useTasks } from "@/lib/queries";
import { memberSchema, type MemberForm } from "@/lib/validations";
import { PROJECT_COLORS } from "@/lib/types";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { FormField } from "@/components/ui/form-field";
import { cn, isOverdue } from "@/lib/utils";
import { t } from "@/lib/i18n";

const CAPACITY = 6; // open tasks per person considered a full load

function TeamView() {
  const { data: me } = useMe();
  const { data: members, isLoading } = useMembers();
  const { data: tasks = [] } = useTasks();
  const { data: projects = [] } = useProjects();
  const remove = useRemoveMember();
  const create = useCreateMember();
  const setAdmin = useSetAdmin();
  const isAdmin = !!me?.isAdmin; // only admins add, remove or promote people
  const highlight = useSearchParams().get("member");
  const [open, setOpen] = useState(false);

  const form = useForm<MemberForm>({ resolver: zodResolver(memberSchema), defaultValues: { name: "", email: "", role: "", color: PROJECT_COLORS[1] } });

  return (
    <>
      <PageHeader title={t("team.title")} description={t("team.description")} actions={isAdmin && <Button onClick={() => setOpen(true)}><Plus /> {t("team.add")}</Button>} />
      {isLoading || !members ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-52" />)}</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {members.map((m, i) => {
            const mine = tasks.filter((t) => t.assigneeId === m.id);
            const openTasks = mine.filter((t) => t.status !== "done");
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
                    <p className="flex items-center gap-1.5 font-semibold">
                      <span className="truncate">{m.name}</span>
                      {m.id === me?.id && <span className="text-xs font-normal text-muted-foreground">{t("common.you")}</span>}
                      {m.isAdmin && <span className="flex-none rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">{t("common.admin")}</span>}
                    </p>
                    <p className="text-sm text-muted-foreground">{m.role}</p>
                    <a dir="ltr" href={`mailto:${m.email}`} className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"><Mail className="h-3 w-3" />{m.email}</a>
                  </div>
                  {isAdmin && m.id !== me?.id && (
                    <div className="flex flex-none">
                      <Button variant="ghost" size="icon" className="text-muted-foreground" disabled={setAdmin.isPending}
                        aria-label={t(m.isAdmin ? "team.removeAdminLabel" : "team.makeAdminLabel", { name: m.name })}
                        title={m.isAdmin ? t("team.removeAdmin") : t("team.makeAdmin")}
                        onClick={() => confirm(t(m.isAdmin ? "team.confirmRemoveAdmin" : "team.confirmMakeAdmin", { name: m.name })) && setAdmin.mutate({ id: m.id, isAdmin: !m.isAdmin })}>
                        {m.isAdmin ? <ShieldOff /> : <ShieldCheck />}
                      </Button>
                      <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" aria-label={t("team.removeLabel", { name: m.name })} title={t("team.remove")}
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
            await create.mutateAsync(v);
            form.reset();
            setOpen(false);
          })}
        >
          <FormField id="m-name" label={t("auth.fullName")} error={form.formState.errors.name?.message}>
            <Input id="m-name" autoFocus {...form.register("name")} />
          </FormField>
          <FormField id="m-email" label={t("auth.email")} error={form.formState.errors.email?.message}>
            <Input id="m-email" dir="ltr" type="email" {...form.register("email")} />
          </FormField>
          <FormField id="m-role" label={t("team.role")} error={form.formState.errors.role?.message}>
            <Input id="m-role" placeholder={t("auth.rolePlaceholder")} {...form.register("role")} />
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
