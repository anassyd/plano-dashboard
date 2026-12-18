<?php

namespace App\Notifications;

use App\Models\Task;
use App\Models\User;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Emailed when someone else assigns you a task. Written in the recipient's language (User::preferredLocale).
 */
class TaskAssigned extends Notification
{
    public function __construct(public Task $task, public User $by) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $url = rtrim(config('app.frontend_url'), '/')."/projects/{$this->task->project_id}?task={$this->task->id}";
        $due = $this->task->due_date?->translatedFormat('j F Y');

        return (new MailMessage)
            ->subject(__(':name assigned you a task: :title', ['name' => $this->by->name, 'title' => $this->task->title]))
            ->greeting(__('Hi :name,', ['name' => strtok($notifiable->name, ' ')]))
            ->line(__(':name assigned you ":title" in :project.', [
                'name' => $this->by->name,
                'title' => $this->task->title,
                'project' => $this->task->project->name,
            ]))
            ->when($due, fn (MailMessage $m) => $m->line(__('Due date: :date', ['date' => $due])))
            ->action(__('Open the task'), $url);
    }
}
