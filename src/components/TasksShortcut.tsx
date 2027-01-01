import { useNavigate } from 'react-router';
import { useTasks } from '../api';
import { TASKS_PATH } from '../layouts/navItems';
import { isDueByMonthEnd, isLate, isReminder } from '../tasks/taskGroups';

/** Atalho para Tarefas com o número das que vencem até o fim do mês, rosa
 * quando há alguma vencida. Se só há lembretes (sem data), mostra uma bolinha
 * no lugar do número. Só no mobile — no desktop Tarefas já está na lateral. */
export function TasksShortcut() {
  const navigate = useNavigate();
  const { data: tasks = [] } = useTasks();
  const due = tasks.filter(isDueByMonthEnd).length;
  const late = tasks.filter(isLate).length;
  const reminders = tasks.filter(isReminder).length;

  const label = [
    'Tarefas',
    due > 0 && `${due} para este mês`,
    late > 0 && `${late} ${late === 1 ? 'vencida' : 'vencidas'}`,
    reminders > 0 && `${reminders} ${reminders === 1 ? 'lembrete' : 'lembretes'} sem data`,
  ].filter(Boolean).join(', ');

  return (
    <button
      className="btn btn-ghost btn-icon mobile-only"
      onClick={() => navigate(TASKS_PATH)}
      aria-label={label}
      style={{ position: 'relative', width: 34, height: 34, fontSize: 16, marginRight: 6 }}
    >
      <i className="ph ph-list-checks" />
      {due > 0 && (
        <span
          style={{
            position: 'absolute', top: -3, left: 19, minWidth: 18, height: 18, padding: '0 5px', borderRadius: 999,
            display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 600, lineHeight: 1,
            color: 'var(--color-bg)', background: late > 0 ? 'var(--color-danger-300)' : 'var(--color-accent-400)',
            boxShadow: '0 0 0 2px var(--color-bg)',
          }}
        >
          {due > 99 ? '99+' : due}
        </span>
      )}
      {due === 0 && reminders > 0 && (
        <span
          style={{
            position: 'absolute', top: 3, left: 23, width: 8, height: 8, borderRadius: 999,
            background: 'var(--color-neutral-400)', boxShadow: '0 0 0 2px var(--color-bg)',
          }}
        />
      )}
    </button>
  );
}
