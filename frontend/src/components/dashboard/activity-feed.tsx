"use client";

import Link from "next/link";
import type { Activity, Member } from "@/lib/types";
import { STATUSES } from "@/lib/types";
import { Avatar } from "@/components/ui/avatar";
import { t, tn, type Key } from "@/lib/i18n";
import { timeAgo } from "@/lib/utils";

const VERBS: Record<string, Key> = {
  joined: "act.joined",
  added: "act.added",
  removed: "act.removed",
  "created project": "act.createdProject",
  "updated project": "act.updatedProject",
  "deleted project": "act.deletedProject",
  created: "act.created",
  completed: "act.completed",
  deleted: "act.deleted",
  "attached a file to": "act.attached",
};

// The server stores what happened as English text ("moved to In review", "completed 3 tasks").
const ENGLISH_STATUS: Record<string, string> = { "To do": "todo", "In progress": "in_progress", "In review": "review", Done: "done" };

/** Shows the server's English activity verb in the current language; unknown verbs are shown as they are. */
export function verbText(verb: string): string {
  if (VERBS[verb]) return t(VERBS[verb]);
  const moved = verb.match(/^moved to (.+)$/);
  if (moved) {
    const status = STATUSES.find((s) => s.value === ENGLISH_STATUS[moved[1]]);
    return t("act.movedTo", { status: status?.label ?? moved[1] });
  }
  const bulk = verb.match(/^(completed|updated) (\d+) tasks?$/);
  if (bulk) return tn(bulk[1] === "completed" ? "n.completedTasks" : "n.updatedTasks", Number(bulk[2]));
  return verb;
}

const targetText = (target: string) => (target === "the team" ? t("act.theTeam") : target);

export function ActivityFeed({ activity, members, limit = 8 }: { activity: Activity[]; members: Member[]; limit?: number }) {
  if (activity.length === 0) return <p className="px-5 pb-5 text-sm text-muted-foreground">{t("act.none")}</p>;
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
              {a.target && (a.projectId ? <Link href={`/projects/${a.projectId}`} className="font-medium hover:underline">{a.target}</Link> : <span className="font-medium">{targetText(a.target)}</span>)}
              <span className="block text-xs text-muted-foreground">{timeAgo(a.createdAt)}</span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}
