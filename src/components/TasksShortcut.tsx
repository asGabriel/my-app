import { useNavigate } from 'react-router';
import { useTasks } from '../api';
import { TASKS_PATH } from '../layouts/navItems';
import { countPending, isLate } from '../tasks/taskGroups';

/** Atalho para Tarefas com o número de pendentes, rosa quando há alguma
 * vencida. Só no mobile — no desktop Tarefas já está na lateral. */
export function TasksShortcut() {
  const navigate = useNavigate();
  const { data: tasks = [] } = useTasks();
  const pending = countPending(tasks);
  const late = tasks.filter(isLate).length;

  const label = [
    'Tarefas',
    pending > 0 && `${pending} ${pending === 1 ? 'pendente' : 'pendentes'}`,
    late > 0 && `${late} ${late === 1 ? 'vencida' : 'vencidas'}`,
  ].filter(Boolean).join(', ');

  return (
    <button
      className="btn btn-ghost btn-icon mobile-only"
      onClick={() => navigate(TASKS_PATH)}
      aria-label={label}
      style={{ position: 'relative', width: 34, height: 34, fontSize: 16, marginRight: 6 }}
    >
      <i className="ph ph-list-checks" />
      {pending > 0 && (
        <span
          style={{
            position: 'absolute', top: -3, left: 19, minWidth: 18, height: 18, padding: '0 5px', borderRadius: 999,
            display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 600, lineHeight: 1,
            color: 'var(--color-bg)', background: late > 0 ? 'var(--color-danger-300)' : 'var(--color-accent-400)',
            boxShadow: '0 0 0 2px var(--color-bg)',
          }}
        >
          {pending > 99 ? '99+' : pending}
        </span>
      )}
    </button>
  );
}
