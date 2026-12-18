"use client";

import { useRef, useState } from "react";
import { Download, FileText, Loader2, Paperclip, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAttachments, useDeleteAttachment, useMembers, useUploadAttachment } from "@/lib/queries";
import { t } from "@/lib/i18n";
import { cn, formatBytes, timeAgo } from "@/lib/utils";

/** Same limit as the server (backend/app/Models/Attachment.php). PHP may allow less; the server then says so. */
const MAX_MB = 10;

/** Files on a task: list, download, remove, and upload by choosing or dropping files. */
export function TaskAttachments({ taskId }: { taskId: string }) {
  const { data: files = [], isLoading } = useAttachments(taskId);
  const { data: members = [] } = useMembers();
  const upload = useUploadAttachment(taskId);
  const remove = useDeleteAttachment(taskId);
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);

  const add = async (list: FileList | null) => {
    for (const file of Array.from(list ?? [])) {
      if (file.size > MAX_MB * 1024 * 1024) {
        toast.error(t("att.tooBig", { name: file.name, mb: MAX_MB }));
        continue;
      }
      setUploading(file.name);
      try {
        await upload.mutateAsync(file);
      } catch {
        // the toast is shown by the mutation
      }
    }
    setUploading(null);
    if (input.current) input.current.value = "";
  };

  return (
    <div>
      <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <Paperclip className="h-4 w-4 text-muted-foreground" /> {t("att.title")}
        {files.length > 0 && <span className="text-xs font-normal text-muted-foreground tabular">{files.length}</span>}
      </p>

      {files.length > 0 && (
        <ul className="mb-2 divide-y rounded-lg border">
          {files.map((f) => {
            const by = members.find((m) => m.id === f.uploaderId);
            return (
              <li key={f.id} className="flex items-center gap-3 px-3 py-2">
                <FileText className="h-4 w-4 flex-none text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <a href={api.attachmentUrl(f.id)} download={f.name} className="block truncate text-sm font-medium hover:underline" dir="auto">
                    {f.name}
                  </a>
                  <p className="text-xs text-muted-foreground">
                    <span dir="ltr">{formatBytes(f.size)}</span> · {t("att.uploaded", { name: by?.name.split(" ")[0] ?? t("common.someone"), time: timeAgo(f.createdAt) })}
                  </p>
                </div>
                <a href={api.attachmentUrl(f.id)} download={f.name} aria-label={t("att.download", { name: f.name })} title={t("att.download", { name: f.name })}
                  className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground">
                  <Download className="h-4 w-4" />
                </a>
                <button
                  onClick={() => confirm(t("att.confirmRemove", { name: f.name })) && remove.mutate(f.id)}
                  disabled={remove.isPending}
                  aria-label={t("att.remove", { name: f.name })}
                  title={t("att.remove", { name: f.name })}
                  className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {!isLoading && files.length === 0 && <p className="mb-2 text-sm text-muted-foreground">{t("att.none")}</p>}

      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); void add(e.dataTransfer.files); }}
        className={cn(
          "flex flex-col items-center gap-1 rounded-lg border-2 border-dashed px-4 py-4 text-center text-sm text-muted-foreground transition-colors",
          dragging && "border-primary bg-primary/5"
        )}
      >
        {uploading ? (
          <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> {t("att.uploading", { name: uploading })}</span>
        ) : (
          <span className="inline-flex flex-wrap items-center justify-center gap-1">
            <Upload className="h-4 w-4" /> {t("att.drop")}
            <button type="button" onClick={() => input.current?.click()} className="font-medium text-primary hover:underline">{t("att.choose")}</button>
          </span>
        )}
        <span className="text-xs">{t("att.limit", { mb: MAX_MB })}</span>
        <input ref={input} type="file" multiple className="sr-only" aria-label={t("att.add")} onChange={(e) => void add(e.target.files)} />
      </div>
    </div>
  );
}
