import { cn, initials } from "@/lib/utils";
import type { Member } from "@/lib/types";
import { t } from "@/lib/i18n";

const SIZES = { xs: "h-6 w-6 text-[10px]", sm: "h-7 w-7 text-[11px]", md: "h-9 w-9 text-xs", lg: "h-14 w-14 text-base" };

export function Avatar({ member, size = "sm", className }: { member?: Pick<Member, "name" | "color"> | null; size?: keyof typeof SIZES; className?: string }) {
  if (!member)
    return <span className={cn("grid flex-none place-items-center rounded-full border border-dashed text-muted-foreground", SIZES[size], className)} title={t("common.unassigned")}>?</span>;
  return (
    <span
      title={member.name}
      className={cn("grid flex-none place-items-center rounded-full font-semibold text-white ring-2 ring-surface", SIZES[size], className)}
      style={{ background: member.color }}
    >
      {initials(member.name)}
    </span>
  );
}

export function AvatarStack({ members, max = 4 }: { members: Member[]; max?: number }) {
  const shown = members.slice(0, max);
  const extra = members.length - shown.length;
  return (
    <div className="flex -space-x-2 rtl:space-x-reverse">
      {shown.map((m) => <Avatar key={m.id} member={m} />)}
      {extra > 0 && <span className="grid h-7 w-7 place-items-center rounded-full bg-secondary text-[11px] font-semibold ring-2 ring-surface">+{extra}</span>}
    </div>
  );
}
