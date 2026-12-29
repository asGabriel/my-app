import { useState } from 'react';
import { useCreateTaskList, useDeleteTaskList, useUpdateTaskList, type Task, type TaskList } from '../../api';
import { countsLabel } from '../../tasks/taskGroups';
import { ConfirmDeleteSheet } from './ConfirmDeleteSheet';

interface TaskListsSheetProps {
  lists: TaskList[];
  tasks: Task[];
  onClose: () => void;
}

/** Cria, renomeia e exclui listas. A padrão ("Geral") aparece sem ações. */
export function TaskListsSheet({ lists, tasks, onClose }: TaskListsSheetProps) {
  const createList = useCreateTaskList();
  const updateList = useUpdateTaskList();
  const deleteList = useDeleteTaskList();

  const [newName, setNewName] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<TaskList | null>(null);

  const tasksOf = (list: TaskList) => tasks.filter((t) => t.listId === list.id);

  /** Mesma regra do backend: maiúsculas não diferenciam, acentos sim. */
  const nameError = (name: string, exceptId?: string): string | null => {
    if (!name) return 'Digite um nome para a lista.';
    const same = lists.find((l) => l.id !== exceptId && l.name.toLowerCase() === name.toLowerCase());
    return same ? `Já existe uma lista chamada “${same.name}”.` : null;
  };

  const handleCreate = async () => {
    const name = newName.trim();
    const invalid = nameError(name);
    setCreateError(invalid);
    if (invalid || createList.isPending) return;
    try {
      await createList.mutateAsync({ name });
      setNewName('');
    } catch (e) {
      setCreateError(e instanceof Error ? e.message : 'Erro ao criar a lista.');
    }
  };

  const startRenaming = (list: TaskList) => {
    setRenameError(null);
    setRenaming({ id: list.id, name: list.name });
  };

  const handleRename = async () => {
    if (!renaming) return;
    const name = renaming.name.trim();
    const invalid = nameError(name, renaming.id);
    setRenameError(invalid);
    if (invalid || updateList.isPending) return;
    try {
      await updateList.mutateAsync({ listId: renaming.id, data: { name } });
      setRenaming(null);
    } catch (e) {
      setRenameError(e instanceof Error ? e.message : 'Erro ao renomear a lista.');
    }
  };

  const errorStyle = { marginTop: 8, fontSize: 12.5, color: 'var(--color-danger-300)' };

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose}>
        <div className="sheet" role="dialog" aria-modal="true" aria-label="Listas" onClick={(e) => e.stopPropagation()}>
          <div className="sheet-grabber" />
          <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 500, fontSize: 17 }}>Listas</div>

          <div style={{ marginTop: 8 }}>
            {lists.map((l) => (
              <div key={l.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--color-divider)' }}>
                {renaming?.id === l.id ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input
                        className="input"
                        type="text"
                        autoFocus
                        aria-label={`Novo nome da lista ${l.name}`}
                        value={renaming.name}
                        onChange={(e) => setRenaming({ id: l.id, name: e.target.value })}
                        onKeyDown={(e) => e.key === 'Enter' && handleRename()}
                        style={{ flex: '1 1 auto', minWidth: 0, minHeight: 44 }}
                      />
                      <button className="btn btn-primary" disabled={updateList.isPending} onClick={handleRename} style={{ minHeight: 44 }}>
                        Salvar
                      </button>
                      <button className="btn btn-ghost tasks-touch-icon" onClick={() => setRenaming(null)} aria-label="Cancelar">
                        <i className="ph ph-x" />
                      </button>
                    </div>
                    {renameError && <div role="alert" style={errorStyle}>{renameError}</div>}
                  </>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, minHeight: 44 }}>
                    <div style={{ flex: '1 1 auto', minWidth: 0 }}>
                      <div className="text-truncate" style={{ fontSize: 14, fontWeight: 500 }}>{l.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--color-neutral-500)', marginTop: 2 }}>{countsLabel(tasksOf(l), ' · ')}</div>
                    </div>
                    {l.isDefault ? (
                      <span style={{ flex: '0 0 auto', fontSize: 12, color: 'var(--color-neutral-400)' }}>Lista padrão</span>
                    ) : (
                      <>
                        <button className="btn btn-ghost tasks-touch-icon" onClick={() => startRenaming(l)} aria-label={`Renomear lista ${l.name}`}>
                          <i className="ph ph-pencil-simple" />
                        </button>
                        <button
                          className="btn btn-ghost tasks-touch-icon"
                          onClick={() => setDeleting(l)}
                          aria-label={`Excluir lista ${l.name}`}
                          style={{ color: 'var(--color-danger-300)' }}
                        >
                          <i className="ph ph-trash" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <input
              className="input"
              type="text"
              placeholder="Nova lista"
              aria-label="Nome da nova lista"
              aria-invalid={createError !== null}
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setCreateError(null);
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              style={{ flex: '1 1 auto', minWidth: 0, minHeight: 44 }}
            />
            <button className="btn btn-primary" disabled={createList.isPending} onClick={handleCreate} style={{ minHeight: 44 }}>
              Criar
            </button>
          </div>
          {createError && <div role="alert" style={errorStyle}>{createError}</div>}

          <button className="btn btn-ghost btn-block" onClick={onClose} style={{ marginTop: 12, minHeight: 44 }}>
            Fechar
          </button>
        </div>
      </div>

      {deleting && (
        <ConfirmDeleteSheet
          title="Excluir lista"
          name={deleting.name}
          consequence={
            tasksOf(deleting).length === 0
              ? 'Esta lista está vazia.'
              : `As tarefas vão para “${lists.find((l) => l.isDefault)?.name ?? 'Geral'}”: ${countsLabel(tasksOf(deleting), ' e ')}. Nenhuma é apagada.`
          }
          onConfirm={async () => {
            await deleteList.mutateAsync({ listId: deleting.id });
            setDeleting(null);
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
