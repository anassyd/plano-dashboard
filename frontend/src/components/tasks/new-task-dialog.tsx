"use client";

import { Dialog } from "@/components/ui/dialog";
import { TaskForm, toTaskInput } from "@/components/tasks/task-form";
import { useCreateTask } from "@/lib/queries";
import { useUI } from "@/store/ui";
import { t } from "@/lib/i18n";

export function NewTaskDialog() {
  const preset = useUI((s) => s.newTaskFor);
  const close = useUI((s) => s.closeNewTask);
  const create = useCreateTask();

  return (
    <Dialog open={preset !== undefined} onClose={close} title={t("tasks.new")} description={t("tasks.newHint")}>
      {preset !== undefined && (
        <TaskForm
          defaults={{ projectId: preset ?? "" }}
          submitLabel={t("tasks.create")}
          onCancel={close}
          onSubmit={async (v) => {
            await create.mutateAsync({ ...toTaskInput(v), subtasks: [] });
            close();
          }}
        />
      )}
    </Dialog>
  );
}
