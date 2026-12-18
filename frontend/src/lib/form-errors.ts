import { ApiError } from "@/lib/api";
import { t } from "@/lib/i18n";

/** Puts server validation messages (422) under the matching fields; anything else goes in a form-level alert. */
export function applyServerErrors(e: unknown, setError: (field: never, err: { message: string }) => void) {
  if (e instanceof ApiError && Object.keys(e.errors).length) {
    for (const [field, messages] of Object.entries(e.errors)) setError(field as never, { message: messages[0] });
  } else {
    setError("root" as never, { message: e instanceof Error ? e.message : t("err.generic") });
  }
}
