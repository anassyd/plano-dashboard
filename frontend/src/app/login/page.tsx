"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, LogIn, MailCheck, Send, UserPlus } from "lucide-react";
import { useLogin, useMe, useRegister } from "@/lib/queries";
import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/form-errors";
import { forgotSchema, loginSchema, registerSchema, type ForgotForm, type LoginForm, type RegisterForm } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { AuthLayout } from "@/components/auth/auth-layout";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

type Mode = "login" | "register" | "forgot";

export default function LoginPage() {
  const router = useRouter();
  const { data: me } = useMe();
  const [mode, setMode] = useState<Mode>("login");

  useEffect(() => {
    if (me) router.replace("/");
  }, [me, router]);

  if (mode === "forgot") {
    return (
      <AuthLayout>
        <ForgotForm onBack={() => setMode("login")} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      footer={mode === "login" && (
        <p className="mt-4 text-center text-xs text-muted-foreground">
          {t("auth.demo")} <span dir="ltr" className="font-mono">anas@plano.dev / password</span>
        </p>
      )}
    >
      <div className="mb-5 grid grid-cols-2 rounded-lg bg-secondary p-1 text-sm font-medium" role="tablist">
        {(["login", "register"] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
            className={cn("h-8 rounded-md transition", mode === m ? "bg-surface shadow-sm" : "text-muted-foreground hover:text-foreground")}>
            {m === "login" ? t("auth.signIn") : t("auth.createAccount")}
          </button>
        ))}
      </div>
      {mode === "login" ? <SignInForm onForgot={() => setMode("forgot")} /> : <RegisterFormView />}
    </AuthLayout>
  );
}

function SignInForm({ onForgot }: { onForgot: () => void }) {
  const login = useLogin();
  const form = useForm<LoginForm>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });
  const { errors, isSubmitting } = form.formState;

  return (
    <form noValidate className="space-y-4" onSubmit={form.handleSubmit(async (v) => {
      try { await login.mutateAsync(v); } catch (e) { applyServerErrors(e, form.setError); }
    })}>
      <FormField id="l-email" label={t("auth.email")} error={errors.email?.message}>
        <Input id="l-email" dir="ltr" type="email" autoComplete="email" autoFocus {...form.register("email")} />
      </FormField>
      <FormField id="l-password" label={t("auth.password")} error={errors.password?.message}>
        <Input id="l-password" dir="ltr" type="password" autoComplete="current-password" {...form.register("password")} />
      </FormField>
      <button type="button" onClick={onForgot} className="-mt-2 text-sm font-medium text-primary hover:underline">{t("auth.forgot")}</button>
      {errors.root && <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>}
      <Button type="submit" className="w-full" disabled={isSubmitting}><LogIn className="rtl:rotate-180" /> {t("auth.signIn")}</Button>
    </form>
  );
}

function RegisterFormView() {
  const register = useRegister();
  const form = useForm<RegisterForm>({ resolver: zodResolver(registerSchema), defaultValues: { name: "", email: "", role: "", password: "" } });
  const { errors, isSubmitting } = form.formState;

  return (
    <form noValidate className="space-y-4" onSubmit={form.handleSubmit(async (v) => {
      try { await register.mutateAsync(v); } catch (e) { applyServerErrors(e, form.setError); }
    })}>
      <FormField id="r-name" label={t("auth.fullName")} error={errors.name?.message}>
        <Input id="r-name" autoComplete="name" autoFocus {...form.register("name")} />
      </FormField>
      <FormField id="r-email" label={t("auth.email")} error={errors.email?.message} hint={t("auth.claimHint")}>
        <Input id="r-email" dir="ltr" type="email" autoComplete="email" {...form.register("email")} />
      </FormField>
      <FormField id="r-role" label={t("auth.roleOptional")} error={errors.role?.message}>
        <Input id="r-role" placeholder={t("auth.rolePlaceholder")} {...form.register("role")} />
      </FormField>
      <FormField id="r-password" label={t("auth.password")} error={errors.password?.message} hint={t("auth.passwordHint")}>
        <Input id="r-password" dir="ltr" type="password" autoComplete="new-password" {...form.register("password")} />
      </FormField>
      {errors.root && <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>}
      <Button type="submit" className="w-full" disabled={isSubmitting}><UserPlus /> {t("auth.createAccount")}</Button>
    </form>
  );
}

/** Asks for a reset link. The server answers the same for every email, so we always show "check your inbox". */
function ForgotForm({ onBack }: { onBack: () => void }) {
  const [sent, setSent] = useState<string | null>(null);
  const form = useForm<ForgotForm>({ resolver: zodResolver(forgotSchema), defaultValues: { email: "" } });
  const { errors, isSubmitting } = form.formState;

  const back = (
    <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
      <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> {t("auth.backToSignIn")}
    </button>
  );

  if (sent) {
    return (
      <div className="space-y-4 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-accent text-accent-foreground"><MailCheck className="h-6 w-6" /></span>
        <p role="status" className="text-sm">{sent}</p>
        {back}
      </div>
    );
  }

  return (
    <form noValidate className="space-y-4" onSubmit={form.handleSubmit(async (v) => {
      try { setSent((await api.forgotPassword(v.email)).message); } catch (e) { applyServerErrors(e, form.setError); }
    })}>
      <div>
        <h1 className="text-lg font-semibold">{t("auth.forgotTitle")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("auth.forgotHint")}</p>
      </div>
      <FormField id="f-email" label={t("auth.email")} error={errors.email?.message}>
        <Input id="f-email" dir="ltr" type="email" autoComplete="email" autoFocus {...form.register("email")} />
      </FormField>
      {errors.root && <p role="alert" className="text-sm text-destructive">{errors.root.message}</p>}
      <Button type="submit" className="w-full" disabled={isSubmitting}><Send className="rtl:-scale-x-100" /> {t("auth.sendLink")}</Button>
      <div className="text-center">{back}</div>
    </form>
  );
}
