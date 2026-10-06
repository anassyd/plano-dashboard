"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "framer-motion";
import { ArrowLeft, Eye, EyeOff, LogIn, MailCheck } from "lucide-react";
import { z } from "zod";
import { useDemo, useForgotPassword, useSignIn } from "@/lib/queries";
import { signInSchema, type SignInForm } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar } from "@/components/ui/avatar";
import { AccessBadge } from "@/components/ui/badge";
import { FormField } from "@/components/ui/form-field";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { t } from "@/lib/i18n";

/** Logo, language switch and a centred card — shared by sign-in, forgot and reset password. */
export function AuthFrame({ children, below }: { children: React.ReactNode; below?: React.ReactNode }) {
  return (
    <div className="relative grid min-h-screen place-items-center bg-background px-4 py-10">
      <LanguageSwitch className="absolute end-4 top-4" />
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary font-mono text-sm font-bold text-primary-foreground">P</span>
          <span className="text-xl font-bold tracking-tight">Plano</span>
        </div>
        <div className="rounded-2xl border bg-surface p-6 shadow-sm">{children}</div>
        {below}
      </motion.div>
    </div>
  );
}

/** Sign in with a team member's email and password. Admins and employees see different things. */
export function SignIn() {
  const [mode, setMode] = useState<"signIn" | "forgot">("signIn");
  const { data: demo } = useDemo();
  const signIn = useSignIn();
  const form = useForm<SignInForm>({ resolver: zodResolver(signInSchema), defaultValues: { email: "", password: "" } });
  const [showPassword, setShowPassword] = useState(false);
  const submit = form.handleSubmit((v) => signIn.mutate(v));
  // Admins first so the demo list starts with someone who can do everything.
  const accounts = [...(demo?.accounts ?? [])].sort((a, b) => (a.access === b.access ? 0 : a.access === "admin" ? -1 : 1));

  if (mode === "forgot") return <ForgotPassword email={form.getValues("email")} onBack={() => setMode("signIn")} />;

  return (
    <AuthFrame
      below={
        demo?.enabled && accounts.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("signIn.demo")} <span className="font-mono normal-case tracking-normal text-foreground">{demo.password}</span>
            </p>
            <ul className="divide-y rounded-xl border bg-surface">
              {accounts.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    disabled={signIn.isPending}
                    onClick={() => {
                      // Fill the form so it's clear what was used, then sign in with the demo password.
                      form.reset({ email: m.email, password: demo.password ?? "" });
                      signIn.mutate({ email: m.email, password: demo.password ?? "" });
                    }}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-start first:rounded-t-xl last:rounded-b-xl hover:bg-secondary"
                  >
                    <Avatar member={m} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{m.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{m.email}</span>
                    </span>
                    <AccessBadge access={m.access} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )
      }
    >
      <h1 className="text-lg font-semibold">{t("signIn.title")}</h1>
      <p className="mt-0.5 text-sm text-muted-foreground">{t("signIn.hint")}</p>
      <form noValidate onSubmit={submit} className="mt-5 space-y-4">
        <FormField id="signin-email" label={t("signIn.email")} error={form.formState.errors.email?.message}>
          <Input id="signin-email" type="email" autoFocus autoComplete="email" placeholder="you@plano.dev" {...form.register("email")} />
        </FormField>
        <FormField id="signin-password" label={t("signIn.password")} error={form.formState.errors.password?.message}>
          <div className="relative">
            <Input id="signin-password" type={showPassword ? "text" : "password"} autoComplete="current-password" className="pe-10" {...form.register("password")} />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={t(showPassword ? "signIn.hide" : "signIn.show")}
              className="absolute end-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </FormField>
        <Button type="submit" className="w-full" disabled={signIn.isPending}>
          <LogIn className="rtl:-scale-x-100" /> {signIn.isPending ? t("signIn.pending") : t("signIn.submit")}
        </Button>
        <button type="button" onClick={() => setMode("forgot")} className="block w-full text-center text-sm font-medium text-primary hover:underline">
          {t("signIn.forgot")}
        </button>
      </form>
    </AuthFrame>
  );
}

const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email("v.email") });

function ForgotPassword({ email, onBack }: { email: string; onBack: () => void }) {
  const forgot = useForgotPassword();
  const form = useForm<z.infer<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema), defaultValues: { email } });

  return (
    <AuthFrame>
      <h1 className="text-lg font-semibold">{t("forgot.title")}</h1>
      {forgot.isSuccess ? (
        <div className="mt-4 flex gap-3 rounded-lg bg-accent p-4 text-sm text-accent-foreground" role="status">
          <MailCheck className="h-5 w-5 flex-none" />
          <p>{t("forgot.sent")}</p>
        </div>
      ) : (
        <>
          <p className="mt-0.5 text-sm text-muted-foreground">{t("forgot.hint")}</p>
          <form noValidate onSubmit={form.handleSubmit((v) => forgot.mutate(v.email))} className="mt-5 space-y-4">
            <FormField id="forgot-email" label={t("signIn.email")} error={form.formState.errors.email?.message}>
              <Input id="forgot-email" type="email" autoFocus autoComplete="email" {...form.register("email")} />
            </FormField>
            <Button type="submit" className="w-full" disabled={forgot.isPending}>{t("forgot.submit")}</Button>
          </form>
        </>
      )}
      <button type="button" onClick={onBack} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
        <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" /> {t("forgot.back")}
      </button>
    </AuthFrame>
  );
}
