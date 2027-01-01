import dayjs from 'dayjs';
import type { Task } from '../api';
import { normalizeText } from '../utils/text';

export interface PendingGroup {
  key: string;
  label: string;
  tasks: Task[];
  late: boolean;
}

export function isCompleted(task: Task): boolean {
  return Boolean(task.completedAt);
}

/** Dias até a data da tarefa: negativo = atrasada; `null` = sem data. */
export function daysUntilDue(task: Task): number | null {
  if (!task.dueDate) return null;
  return dayjs(task.dueDate).startOf('day').diff(dayjs().startOf('day'), 'day');
}

export function isLate(task: Task): boolean {
  const days = daysUntilDue(task);
  return !isCompleted(task) && days !== null && days < 0;
}

/** Pendente com data até o fim do mês atual, o que inclui as vencidas de
 * meses anteriores. */
export function isDueByMonthEnd(task: Task): boolean {
  return !isCompleted(task) && Boolean(task.dueDate) && !dayjs(task.dueDate).isAfter(dayjs(), 'month');
}

/** Pendente sem data: um lembrete, a ser atualizado em algum momento. */
export function isReminder(task: Task): boolean {
  return !isCompleted(task) && !task.dueDate;
}

/** Busca só pelo nome, sem diferenciar acentos nem maiúsculas. */
export function matchesSearch(task: Task, search: string): boolean {
  return normalizeText(task.name).includes(normalizeText(search.trim()));
}

/** Pendentes por data: atrasadas, próximas e os lembretes (sem data), que mantêm a
 * ordem da API (mais novas primeiro). */
export function groupPending(tasks: Task[]): PendingGroup[] {
  const pending = tasks.filter((t) => !isCompleted(t));
  const dated = pending
    .filter((t) => t.dueDate)
    .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''));

  return [
    { key: 'late', label: 'Vencidas', tasks: dated.filter(isLate), late: true },
    { key: 'next', label: 'Próximas', tasks: dated.filter((t) => !isLate(t)), late: false },
    { key: 'undated', label: 'Lembretes', tasks: pending.filter(isReminder), late: false },
  ].filter((g) => g.tasks.length > 0);
}

/** Concluídas, da mais recente para a mais antiga. */
export function completedTasks(tasks: Task[]): Task[] {
  return tasks
    .filter(isCompleted)
    .sort((a, b) => dayjs(b.completedAt).valueOf() - dayjs(a.completedAt).valueOf());
}

export function countPending(tasks: Task[]): number {
  return tasks.filter((t) => !isCompleted(t)).length;
}

/** "2 dias de atraso", "Vence hoje", "Amanhã", "Em 5 dias" ou "15/01". */
export function dueLabel(task: Task): string | null {
  const days = daysUntilDue(task);
  if (days === null) return null;
  if (days < 0) return `${days === -1 ? '1 dia' : `${-days} dias`} de atraso`;
  if (days === 0) return 'Vence hoje';
  if (days === 1) return 'Amanhã';
  if (days < 7) return `Em ${days} dias`;
  return dayjs(task.dueDate).format('DD/MM');
}

export function completedLabel(task: Task): string | null {
  if (!task.completedAt) return null;
  const date = dayjs(task.completedAt);
  const days = dayjs().startOf('day').diff(date.startOf('day'), 'day');
  if (days <= 0) return 'Concluída hoje';
  if (days === 1) return 'Concluída ontem';
  return `Concluída em ${date.format('DD/MM')}`;
}

/** "3 pendentes e 1 concluída" — os números de uma lista. */
export function countsLabel(tasks: Task[], separator: string): string {
  const pending = countPending(tasks);
  const completed = tasks.length - pending;
  return [
    `${pending} ${pending === 1 ? 'pendente' : 'pendentes'}`,
    `${completed} ${completed === 1 ? 'concluída' : 'concluídas'}`,
  ].join(separator);
}
