"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { applyServerErrors } from "@/lib/form-errors";
import { setSignedIn } from "@/lib/queries";
import { resetSchema, type ResetForm } from "@/lib/validations";
import { t } from "@/lib/i18n";
import { AuthLayout } from "@/components/auth/auth-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";

/** Opened from the "reset your password" email: /reset-password?token=…&email=… */
function ResetPasswordView() {
  const params = useSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const token = params.get("token") ?? "";
  const email = params.get("email") ?? "";
  const form = useForm<ResetForm>({ resolver: zodResolver(resetSchema), defaultValues: { password: "" } });
  const { errors, isSubmitting } = form.formState;

  if (!token || !email) {
    return (
      <AuthLayout>
        <p role="alert" className="text-sm">{t("auth.resetIncomplete")}</p>
        <Link href="/login" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">{t("auth.backToSignIn")}</Link>
      </AuthLayout>
    );
  }

  // The server rejects a used or expired link on the "token" field.
  const linkError = (errors as { token?: { message?: string } }).token?.message;

  return (
    <AuthLayout>
      <form noValidate className="space-y-4" onSubmit={form.handleSubmit(async (v) => {
        try {
          const { message } = await api.resetPassword({ token, email, password: v.password });
          // Resetting signs the member out everywhere, this browser included.
          setSignedIn(qc, null);
          toast.success(message);
          router.replace("/login");
        } catch (e) {
          applyServerErrors(e, form.setError);
        }
      })}>
        <div>
          <h1 className="text-lg font-semibold">{t("auth.resetTitle")}</h1>
          <p className="mt-1 text-sm text-muted-foreground" dir="ltr">{email}</p>
        </div>
        <FormField id="r-new-password" label={t("auth.newPassword")} error={errors.password?.message} hint={t("auth.passwordHint")}>
          <Input id="r-new-password" dir="ltr" type="password" autoComplete="new-password" autoFocus {...form.register("password")} />
        </FormField>
        {(linkError || errors.root) && (
          <div role="alert" className="space-y-1 text-sm text-destructive">
            <p>{linkError ?? errors.root?.message}</p>
            {linkError && <Link href="/login" className="font-medium text-primary hover:underline">{t("auth.askNewLink")}</Link>}
          </div>
        )}
        <Button type="submit" className="w-full" disabled={isSubmitting}><KeyRound /> {t("auth.savePassword")}</Button>
      </form>
    </AuthLayout>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordView />
    </Suspense>
  );
}
