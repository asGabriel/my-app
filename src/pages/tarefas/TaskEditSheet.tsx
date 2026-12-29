import { useState } from 'react';
import { useUpdateTask, type Task, type TaskList, type UpdateTaskRequest } from '../../api';

interface TaskEditSheetProps {
  task: Task;
  lists: TaskList[];
  onDelete: () => void;
  onClose: () => void;
}

export function TaskEditSheet({ task, lists, onDelete, onClose }: TaskEditSheetProps) {
  const updateTask = useUpdateTask();
  const [form, setForm] = useState({
    name: task.name,
    listId: task.listId,
    dueDate: task.dueDate ?? '',
    note: task.note ?? '',
  });
  const [error, setError] = useState<string | null>(null);

  const name = form.name.trim();
  const note = form.note.trim();

  /** Só os campos alterados: ausente = o backend mantém o valor atual. */
  const changes = (): UpdateTaskRequest => {
    const data: UpdateTaskRequest = {};
    if (name !== task.name) data.name = name;
    if (form.listId !== task.listId) data.listId = form.listId;
    if (form.dueDate !== (task.dueDate ?? '')) data.dueDate = form.dueDate || null;
    if (note !== (task.note ?? '')) data.note = note || null;
    return data;
  };

  const handleSave = async () => {
    const data = changes();
    if (Object.keys(data).length === 0) return onClose();
    setError(null);
    try {
      await updateTask.mutateAsync({ taskId: task.id, data });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar a tarefa.');
    }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Editar tarefa" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <div className="field-kicker">Editar tarefa</div>

        <div className="field" style={{ marginTop: 14 }}>
          <label htmlFor="task-edit-name">Nome</label>
          <input
            className="input"
            id="task-edit-name"
            type="text"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
        </div>

        <div style={{ marginTop: 16 }} role="group" aria-label="Lista">
          <div className="field-kicker">Lista</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 6px' }}>
            {lists.map((l) => (
              <button
                key={l.id}
                className="tasks-pill-hit"
                aria-pressed={form.listId === l.id}
                onClick={() => setForm((f) => ({ ...f, listId: l.id }))}
              >
                <span className={form.listId === l.id ? 'pill pill-active' : 'pill'}>{l.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, marginTop: 10 }}>
          <div className="field" style={{ flex: '0 1 180px', minWidth: 0 }}>
            <label htmlFor="task-edit-due-date">Data (opcional)</label>
            <input
              className="input"
              id="task-edit-due-date"
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
              style={{ colorScheme: 'dark' }}
            />
          </div>
          {form.dueDate && (
            <button className="btn btn-ghost" onClick={() => setForm((f) => ({ ...f, dueDate: '' }))} style={{ minHeight: 36, fontSize: 13, padding: '0 8px' }}>
              Limpar data
            </button>
          )}
        </div>

        <div className="field" style={{ marginTop: 14 }}>
          <label htmlFor="task-edit-note">Observação (opcional)</label>
          <textarea
            className="input"
            id="task-edit-note"
            rows={3}
            value={form.note}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
            style={{ resize: 'vertical' }}
          />
        </div>

        {task.createdByName && (
          <div style={{ marginTop: 10, fontSize: 12.5, color: 'var(--color-neutral-500)' }}>Criada por {task.createdByName}</div>
        )}

        {error && <div role="alert" style={{ marginTop: 12, fontSize: 12.5, color: 'var(--color-danger-300)' }}>{error}</div>}

        <button
          className="btn btn-primary btn-block"
          disabled={updateTask.isPending || !name}
          onClick={handleSave}
          style={{ marginTop: 18, minHeight: 44 }}
        >
          {updateTask.isPending ? 'Salvando…' : 'Salvar'}
        </button>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
          <button className="btn btn-ghost" onClick={onDelete} style={{ minHeight: 44, color: 'var(--color-danger-300)' }}>
            <i className="ph ph-trash" />
            Excluir
          </button>
          <button className="btn btn-ghost" onClick={onClose} style={{ minHeight: 44 }}>
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
