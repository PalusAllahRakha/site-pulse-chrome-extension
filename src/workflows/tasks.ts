import type { SeoIssue } from '@/types';
import type { SeoTask, TaskStatus } from '@/types/workflows';

const KEY = 'seoTasks';

export async function listTasks(): Promise<SeoTask[]> {
  const result = await chrome.storage.local.get(KEY);
  return (result[KEY] as SeoTask[] | undefined) ?? [];
}

export async function saveTask(task: SeoTask): Promise<void> {
  const tasks = await listTasks();
  const idx = tasks.findIndex((t) => t.id === task.id);
  if (idx >= 0) tasks[idx] = task;
  else tasks.unshift(task);
  await chrome.storage.local.set({ [KEY]: tasks.slice(0, 200) });
}

export async function deleteTask(id: string): Promise<void> {
  const tasks = await listTasks();
  await chrome.storage.local.set({ [KEY]: tasks.filter((t) => t.id !== id) });
}

export function taskFromIssue(
  issue: SeoIssue,
  opts?: { url?: string; projectId?: string; assignee?: string },
): SeoTask {
  const now = new Date().toISOString();
  return {
    id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: issue.title,
    description: issue.description,
    priority:
      issue.severity === 'critical' || issue.severity === 'high'
        ? issue.severity
        : issue.severity === 'info'
          ? 'low'
          : issue.severity,
    status: 'open',
    url: opts?.url || issue.url,
    projectId: opts?.projectId,
    issueId: issue.id,
    assignee: opts?.assignee,
    notes: '',
    createdAt: now,
    updatedAt: now,
    evidence: issue.evidence,
  };
}

export async function updateTaskStatus(id: string, status: TaskStatus): Promise<SeoTask | null> {
  const tasks = await listTasks();
  const task = tasks.find((t) => t.id === id);
  if (!task) return null;
  task.status = status;
  task.updatedAt = new Date().toISOString();
  await saveTask(task);
  return task;
}

export function tasksToCsv(tasks: SeoTask[]): string {
  const header = ['id', 'title', 'priority', 'status', 'url', 'assignee', 'notes', 'evidence'];
  const rows = tasks.map((t) =>
    [t.id, t.title, t.priority, t.status, t.url || '', t.assignee || '', t.notes, t.evidence || '']
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}
