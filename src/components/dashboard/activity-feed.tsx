"use client";

import Link from "next/link";
import type { Activity, Member } from "@/lib/types";
import { STATUSES } from "@/lib/types";
import { t, timeAgo, type Key } from "@/lib/i18n";
import { en } from "@/lib/i18n/en";
import { Avatar } from "@/components/ui/avatar";

// Activity is stored in English (see api.ts log()); translate it for display.
const VERBS: Record<string, Key> = {
  "created project": "activity.createdProject",
  "updated project": "activity.updatedProject",
  "deleted project": "activity.deletedProject",
  created: "activity.created",
  completed: "activity.completed",
  deleted: "activity.deleted",
  added: "activity.added",
  removed: "activity.removed",
  "commented on": "activity.commentedOn",
  attached: "activity.attached",
};

export function verbText(verb: string) {
  if (VERBS[verb]) return t(VERBS[verb]);
  const moved = verb.match(/^moved to (.+)$/);
  if (moved) {
    const status = STATUSES.find((s) => en[`status.${s.value}`] === moved[1]);
    return t("activity.movedTo", { status: status?.label ?? moved[1] });
  }
  const many = verb.match(/^(completed|updated) (\d+) tasks$/);
  if (many) return t(many[1] === "completed" ? "activity.completedMany" : "activity.updatedMany", { n: many[2] });
  return verb;
}

export function ActivityFeed({ activity, members, limit = 8 }: { activity: Activity[]; members: Member[]; limit?: number }) {
  if (activity.length === 0) return <p className="px-5 pb-5 text-sm text-muted-foreground">{t("activity.empty")}</p>;
  return (
    <ol className="relative space-y-4 px-5 pb-5">
      {activity.slice(0, limit).map((a) => {
        const m = members.find((x) => x.id === a.memberId);
        return (
          <li key={a.id} className="flex gap-3 text-sm">
            <Avatar member={m} size="xs" className="mt-0.5" />
            <p className="min-w-0 flex-1 leading-snug">
              <span className="font-medium">{m?.name.split(" ")[0] ?? t("common.someone")}</span>{" "}
              <span className="text-muted-foreground">{verbText(a.verb)}</span>{" "}
              {a.target && (a.projectId ? <Link href={`/projects/${a.projectId}`} className="font-medium hover:underline"><bdi>{a.target}</bdi></Link> : <span className="font-medium"><bdi>{a.target}</bdi></span>)}
              <span className="block text-xs text-muted-foreground">{timeAgo(a.createdAt)}</span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}
