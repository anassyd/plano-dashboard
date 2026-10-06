"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Download, History, Paperclip, Send, Trash2, Upload } from "lucide-react";
import type { Member, Task } from "@/lib/types";
import { api } from "@/lib/api";
import {
  attempt,
  useAddComment,
  useAttachments,
  useComments,
  useDeleteAttachment,
  useDeleteComment,
  useMe,
  useMembers,
  useProjects,
  useTaskActivity,
  useUploadAttachment,
} from "@/lib/queries";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { verbText } from "@/components/dashboard/activity-feed";
import { t, timeAgo } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const MAX_MB = 10;
const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/* ---------------- comments ---------------- */

/** Highlights "@Name" for the members a comment actually mentions. */
function CommentBody({ body, mentions, members }: { body: string; mentions: string[]; members: Member[] }) {
  const names = members.filter((m) => mentions.includes(m.id)).map((m) => `@${m.name}`);
  if (!names.length) return <bdi>{body}</bdi>;
  const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = body.split(new RegExp(`(${escaped.join("|")})`, "g"));
  return <bdi>{parts.map((p, i) => (names.includes(p) ? <span key={i} className="rounded bg-accent px-1 font-medium text-accent-foreground">{p}</span> : p))}</bdi>;
}

export function TaskComments({ task }: { task: Task }) {
  const { data: comments = [], isLoading } = useComments(task.id);
  const { data: members = [] } = useMembers();
  const { data: projects = [] } = useProjects();
  const { me, isAdmin } = useMe();
  const add = useAddComment(task.id);
  const remove = useDeleteComment();
  const [text, setText] = useState("");
  const [query, setQuery] = useState<string | null>(null); // text after "@" while typing a mention
  const [active, setActive] = useState(0);
  const box = useRef<HTMLTextAreaElement>(null);
  const caretAfterPick = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (caretAfterPick.current === null || !box.current) return;
    box.current.setSelectionRange(caretAfterPick.current, caretAfterPick.current);
    caretAfterPick.current = null;
  }, [text]);

  // People who can see the task: its project's members and admins.
  const project = projects.find((p) => p.id === task.projectId);
  const mentionable = useMemo(
    () => members.filter((m) => m.id !== me?.id && (m.access === "admin" || project?.memberIds.includes(m.id))),
    [members, me?.id, project]
  );
  const suggestions = query === null ? [] : mentionable.filter((m) => m.name.toLowerCase().includes(query.toLowerCase())).slice(0, 6);

  const onChange = (value: string) => {
    setText(value);
    const caret = box.current?.selectionStart ?? value.length;
    const match = value.slice(0, caret).match(/(?:^|\s)@([^\s@]{0,30})$/);
    setQuery(match ? match[1] : null);
    setActive(0);
  };
  const pick = (m: Member) => {
    const el = box.current;
    const caret = el?.selectionStart ?? text.length;
    const before = text.slice(0, caret).replace(/@([^\s@]{0,30})$/, `@${m.name} `);
    caretAfterPick.current = before.length;
    setText(before + text.slice(caret));
    setQuery(null);
    el?.focus();
  };
  const send = async () => {
    const body = text.trim();
    if (!body) return;
    const mentions = mentionable.filter((m) => body.includes(`@${m.name}`)).map((m) => m.id);
    if ((await attempt(add.mutateAsync({ body, mentions }))).ok) setText("");
  };

  return (
    <section>
      <p className="mb-3 text-sm font-semibold">{t("taskSheet.comments")}</p>
      {!isLoading && comments.length === 0 && <p className="mb-3 text-sm text-muted-foreground">{t("taskSheet.noComments")}</p>}
      <ul className="mb-3 space-y-3">
        {comments.map((c) => {
          const author = members.find((m) => m.id === c.authorId);
          return (
            <li key={c.id} className="group flex gap-3">
              <Avatar member={author} size="sm" />
              <div className="min-w-0 flex-1 rounded-xl bg-secondary px-3 py-2">
                <p className="flex items-center gap-2 text-xs">
                  <span className="font-semibold">{author?.name ?? t("common.someone")}</span>
                  <span className="text-muted-foreground">{timeAgo(c.createdAt)}</span>
                  {(isAdmin || c.authorId === me?.id) && (
                    <button
                      onClick={() => confirm(t("taskSheet.confirmDeleteComment")) && remove.mutate(c.id)}
                      aria-label={t("taskSheet.deleteComment")}
                      className="ms-auto text-muted-foreground opacity-0 hover:text-destructive focus:opacity-100 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm"><CommentBody body={c.body} mentions={c.mentions} members={members} /></p>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="relative">
        <textarea
          ref={box}
          value={text}
          rows={2}
          maxLength={5000}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (suggestions.length) {
              if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => (i + 1) % suggestions.length); return; }
              if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => (i - 1 + suggestions.length) % suggestions.length); return; }
              if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(suggestions[active]); return; }
              if (e.key === "Escape") { e.stopPropagation(); setQuery(null); return; }
            }
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); }
          }}
          placeholder={t("taskSheet.commentPlaceholder")}
          aria-label={t("taskSheet.comments")}
          className="w-full resize-none rounded-lg border border-input bg-surface px-3 py-2 pe-12 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <Button size="icon" className="absolute bottom-2 end-2 h-8 w-8" onClick={send} disabled={!text.trim() || add.isPending} aria-label={t("taskSheet.send")}>
          <Send className="rtl:-scale-x-100" />
        </Button>
        {suggestions.length > 0 && (
          <ul role="listbox" className="absolute bottom-full z-10 mb-1 w-64 overflow-hidden rounded-lg border bg-surface py-1 shadow-lg">
            {suggestions.map((m, i) => (
              <li key={m.id} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); pick(m); }}
                  className={cn("flex w-full items-center gap-2 px-3 py-1.5 text-start text-sm", i === active && "bg-secondary")}
                >
                  <Avatar member={m} size="xs" />
                  <span className="truncate">{m.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/* ---------------- attachments ---------------- */

export function TaskAttachments({ task, canEdit }: { task: Task; canEdit: boolean }) {
  const { data: files = [] } = useAttachments(task.id);
  const { data: members = [] } = useMembers();
  const { me, isAdmin } = useMe();
  const upload = useUploadAttachment(task.id);
  const remove = useDeleteAttachment();
  const input = useRef<HTMLInputElement>(null);

  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">{t("taskSheet.attachments")}</p>
        {canEdit && (
          <>
            <input
              ref={input}
              type="file"
              className="sr-only"
              aria-label={t("taskSheet.upload")}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) upload.mutate(file);
              }}
            />
            <Button variant="outline" size="sm" onClick={() => input.current?.click()} disabled={upload.isPending} title={t("taskSheet.maxSize", { mb: MAX_MB })}>
              <Upload /> {upload.isPending ? t("taskSheet.uploading") : t("taskSheet.upload")}
            </Button>
          </>
        )}
      </div>
      {files.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("taskSheet.noAttachments")}</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <Paperclip className="h-4 w-4 flex-none text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <a href={api.attachmentUrl(f.id)} className="block truncate font-medium hover:underline" aria-label={t("taskSheet.download", { name: f.name })}><bdi>{f.name}</bdi></a>
                <span className="text-xs text-muted-foreground">{fileSize(f.size)} · {members.find((m) => m.id === f.uploaderId)?.name ?? t("common.someone")} · {timeAgo(f.createdAt)}</span>
              </span>
              <a href={api.attachmentUrl(f.id)} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary" aria-label={t("taskSheet.download", { name: f.name })}>
                <Download className="h-4 w-4" />
              </a>
              {(isAdmin || f.uploaderId === me?.id) && (
                <button
                  onClick={() => confirm(t("taskSheet.confirmDeleteFile", { name: f.name })) && remove.mutate(f.id)}
                  className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-destructive"
                  aria-label={t("taskSheet.deleteFile", { name: f.name })}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------------- history ---------------- */

export function TaskHistory({ task }: { task: Task }) {
  const [open, setOpen] = useState(false);
  const { data: entries = [] } = useTaskActivity(task.id);
  const { data: members = [] } = useMembers();

  return (
    <section>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-2 text-sm font-semibold">
        <History className="h-4 w-4 text-muted-foreground" /> {t("taskSheet.history")}
        <span className="text-xs font-normal text-muted-foreground tabular">{entries.length}</span>
      </button>
      {open && (
        entries.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">{t("taskSheet.noHistory")}</p>
        ) : (
          <ol className="mt-3 space-y-2 border-s ps-4">
            {entries.map((a) => {
              const m = members.find((x) => x.id === a.memberId);
              return (
                <li key={a.id} className="text-sm">
                  <span className="font-medium">{m?.name ?? t("common.someone")}</span>{" "}
                  <span className="text-muted-foreground">{verbText(a.verb)}</span>{" "}
                  {a.verb === "attached" && <><bdi className="font-medium">{a.target}</bdi>{" "}</>}
                  <span className="text-xs text-muted-foreground">· {timeAgo(a.createdAt)}</span>
                </li>
              );
            })}
          </ol>
        )
      )}
    </section>
  );
}
