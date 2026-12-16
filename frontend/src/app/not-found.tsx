"use client";

import Link from "next/link";
import { t } from "@/lib/i18n";

export default function NotFound() {
  return (
    <div className="grid place-items-center py-24 text-center">
      <p className="font-mono text-6xl font-semibold text-primary">404</p>
      <p className="mt-3 font-semibold">{t("notFound.title")}</p>
      <Link href="/" className="mt-6 text-sm font-medium text-primary hover:underline">{t("notFound.back")}</Link>
    </div>
  );
}
