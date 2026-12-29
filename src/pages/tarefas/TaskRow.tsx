import type { Task } from '../../api';
import { SwipeableRow, type SwipeSide } from '../../components/SwipeableRow';
import { completedLabel, daysUntilDue, dueLabel, isCompleted, isLate } from '../../tasks/taskGroups';

interface TaskRowProps {
  task: Task;
  /** Só quando a tela mistura listas (em "Todas" ou na busca). */
  listName?: string;
  open: SwipeSide | null;
  onOpenChange: (side: SwipeSide | null) => void;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** Uma tarefa: o círculo conclui, o texto edita e deslizar da esquerda para a
 * direita revela o "Excluir" (que também existe na edição). */
export function TaskRow({ task, listName, open, onOpenChange, onToggle, onEdit, onDelete }: TaskRowProps) {
  const done = isCompleted(task);
  const late = isLate(task);
  const highlight = late || (!done && daysUntilDue(task) === 0);
  const date = done ? completedLabel(task) : dueLabel(task);

  return (
    <SwipeableRow
      startActions={[{ key: 'delete', label: 'Excluir', icon: 'ph ph-trash', tone: 'danger', onClick: onDelete }]}
      open={open}
      onOpenChange={onOpenChange}
    >
      <div className="tasks-row">
        {done ? (
          <span className="tasks-row-circle tasks-row-circle-done" aria-hidden>
            <i className="ph ph-check" />
          </span>
        ) : (
          <button className="tasks-row-check" onClick={onToggle} aria-label={`Concluir: ${task.name}`}>
            <span className={late ? 'tasks-row-circle tasks-row-circle-late' : 'tasks-row-circle'} />
          </button>
        )}

        <button className="tasks-row-body" onClick={onEdit}>
          <span className="tasks-row-name" style={{ color: done ? 'var(--color-neutral-400)' : undefined }}>{task.name}</span>
          {(date || listName || task.note) && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2, fontSize: 12, color: 'var(--color-neutral-500)' }}>
              {date && (
                <span
                  style={{
                    whiteSpace: 'nowrap', fontWeight: highlight ? 500 : undefined,
                    color: late ? 'var(--color-danger-300)' : highlight ? 'var(--color-accent-300)' : undefined,
                  }}
                >
                  {date}
                </span>
              )}
              {date && listName && <span aria-hidden>·</span>}
              {listName && <span className="text-truncate" style={{ minWidth: 0 }}>{listName}</span>}
              {task.note && <i className="ph ph-note" role="img" aria-label="Tem observação" style={{ fontSize: 14 }} />}
            </span>
          )}
        </button>

        {done && (
          <button
            className="btn btn-ghost"
            onClick={onToggle}
            aria-label={`Reabrir: ${task.name}`}
            style={{ flex: '0 0 auto', minHeight: 44, marginLeft: 8, fontSize: 12.5 }}
          >
            <i className="ph ph-arrow-counter-clockwise" />
            Reabrir
          </button>
        )}
      </div>
    </SwipeableRow>
  );
}
