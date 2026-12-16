"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LogIn, UserPlus } from "lucide-react";
import { useLogin, useMe, useRegister } from "@/lib/queries";
import { ApiError } from "@/lib/api";
import { loginSchema, registerSchema, type LoginForm, type RegisterForm } from "@/lib/validations";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { LanguageToggle } from "@/components/layout/topbar";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

type Mode = "login" | "register";

export default function LoginPage() {
  const router = useRouter();
  const { data: me } = useMe();
  const [mode, setMode] = useState<Mode>("login");

  useEffect(() => {
    if (me) router.replace("/");
  }, [me, router]);

  return (
    <div className="relative grid min-h-screen place-items-center px-4 py-10">
      <LanguageToggle className="absolute end-4 top-4" />
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary font-mono text-sm font-bold text-primary-foreground">P</span>
          <span className="text-xl font-bold tracking-tight">Plano</span>
        </div>
        <Card className="p-6">
          <div className="mb-5 grid grid-cols-2 rounded-lg bg-secondary p-1 text-sm font-medium" role="tablist">
            {(["login", "register"] as const).map((m) => (
              <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
                className={cn("h-8 rounded-md transition", mode === m ? "bg-surface shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                {m === "login" ? t("auth.signIn") : t("auth.createAccount")}
              </button>
            ))}
          </div>
          {mode === "login" ? <SignInForm /> : <RegisterFormView />}
        </Card>
        {mode === "login" && (
          <p className="mt-4 text-center text-xs text-muted-foreground">
            {t("auth.demo")} <span dir="ltr" className="font-mono">anas@plano.dev / password</span>
          </p>
        )}
      </div>
    </div>
  );
}

/** Puts server validation messages (422) under the matching fields. */
function applyServerErrors(e: unknown, setError: (field: never, err: { message: string }) => void) {
  if (e instanceof ApiError && Object.keys(e.errors).length) {
    for (const [field, messages] of Object.entries(e.errors)) setError(field as never, { message: messages[0] });
  } else {
    setError("root" as never, { message: e instanceof Error ? e.message : t("err.generic") });
  }
}

function SignInForm() {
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
