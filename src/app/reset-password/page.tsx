"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";
import { z } from "zod";
import { useResetForgottenPassword } from "@/lib/queries";
import { AuthFrame } from "@/components/auth/sign-in";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { t } from "@/lib/i18n";

const schema = z
  .object({ password: z.string().min(6, "v.min6").max(100, "v.tooLong"), confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "v.passwordMatch", path: ["confirm"] });

/** Opened from the "forgot password" email. Works without being signed in (see AppShell). */
function ResetPassword() {
  const token = useSearchParams().get("token") ?? "";
  const reset = useResetForgottenPassword();
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { password: "", confirm: "" } });

  return (
    <AuthFrame>
      <h1 className="text-lg font-semibold">{t("reset.title")}</h1>
      {reset.isSuccess ? (
        <div className="mt-4 space-y-4" role="status">
          <p className="flex gap-3 rounded-lg bg-accent p-4 text-sm text-accent-foreground"><CheckCircle2 className="h-5 w-5 flex-none" />{t("reset.done")}</p>
          {/* Full page load so the app starts fresh on the sign-in screen. */}
          <Button asChild className="w-full"><a href="/">{t("reset.goSignIn")}</a></Button>
        </div>
      ) : (
        <>
          <p className="mt-0.5 text-sm text-muted-foreground">{t("reset.hint")}</p>
          {(!token || reset.isError) && <p role="alert" className="mt-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{reset.error?.message ?? t("reset.invalid")}</p>}
          <form noValidate onSubmit={form.handleSubmit((v) => reset.mutate({ token, password: v.password }))} className="mt-5 space-y-4">
            <FormField id="reset-password" label={t("settings.newPassword")} error={form.formState.errors.password?.message}>
              <Input id="reset-password" type="password" autoFocus autoComplete="new-password" {...form.register("password")} />
            </FormField>
            <FormField id="reset-confirm" label={t("settings.confirmPassword")} error={form.formState.errors.confirm?.message}>
              <Input id="reset-confirm" type="password" autoComplete="new-password" {...form.register("confirm")} />
            </FormField>
            <Button type="submit" className="w-full" disabled={!token || reset.isPending}>{t("reset.submit")}</Button>
          </form>
          <Link href="/" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">{t("forgot.back")}</Link>
        </>
      )}
    </AuthFrame>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPassword />
    </Suspense>
  );
}
