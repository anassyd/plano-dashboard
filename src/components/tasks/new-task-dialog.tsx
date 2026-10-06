"use client";

import { Dialog } from "@/components/ui/dialog";
import { TaskForm, toTaskInput } from "@/components/tasks/task-form";
import { attempt, useCreateTask } from "@/lib/queries";
import { useUI } from "@/store/ui";
import { t } from "@/lib/i18n";

export function NewTaskDialog() {
  const preset = useUI((s) => s.newTaskFor);
  const close = useUI((s) => s.closeNewTask);
  const create = useCreateTask();

  return (
    <Dialog open={preset !== undefined} onClose={close} title={t("common.newTask")} description={t("newTask.hint")}>
      {preset !== undefined && (
        <TaskForm
          defaults={{ projectId: preset ?? "" }}
          submitLabel={t("common.createTask")}
          onCancel={close}
          onSubmit={async (v) => {
            if ((await attempt(create.mutateAsync({ ...toTaskInput(v), subtasks: [] }))).ok) close();
          }}
        />
      )}
    </Dialog>
  );
}
