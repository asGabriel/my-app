import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useCreateTask, useDeleteTask, useTaskLists, useTasks, useUpdateTask, type Task } from '../../api';
import type { SwipeSide } from '../../components/SwipeableRow';
import { completedTasks, countPending, groupPending, isCompleted, matchesSearch } from '../../tasks/taskGroups';
import { ConfirmDeleteSheet } from './ConfirmDeleteSheet';
import { TaskEditSheet } from './TaskEditSheet';
import { TaskListsSheet } from './TaskListsSheet';
import { TaskRow } from './TaskRow';
import './tarefas.css';

const TOAST_MS = 5000;

interface Toast {
  text: string;
  /** Tarefa recém-concluída, que o "Desfazer" reabre. */
  undo?: Task;
}

export function TarefasPage() {
  const navigate = useNavigate();
  const listsQuery = useTaskLists();
  const tasksQuery = useTasks();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [completedOpen, setCompletedOpen] = useState(false);
  // Uma linha com o "Excluir" à mostra por vez: abrir outra fecha a anterior.
  const [swiped, setSwiped] = useState<{ id: string; side: SwipeSide } | null>(null);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [managingLists, setManagingLists] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const addInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const lists = listsQuery.data ?? [];
  const tasks = tasksQuery.data ?? [];
  const isLoading = listsQuery.isLoading || tasksQuery.isLoading;
  // Uma atualização que falha em segundo plano não esconde o que já carregou.
  const error = (!listsQuery.data && listsQuery.error) || (!tasksQuery.data && tasksQuery.error) || null;
  const ready = !isLoading && !error;

  // Uma lista excluída (aqui ou por outra pessoa) cai para "Todas".
  const selected = lists.find((l) => l.id === selectedId) ?? null;
  const targetList = selected ?? lists.find((l) => l.isDefault) ?? null;

  const query = search.trim();
  const searching = query !== '';
  // A busca olha todas as listas, mesmo com uma selecionada.
  const visible = tasks.filter((t) => (searching ? matchesSearch(t, query) : !selected || t.listId === selected.id));
  const groups = groupPending(visible);
  const completed = completedTasks(visible);
  const showCompleted = searching || completedOpen;

  const addTask = async (rawName: string) => {
    const name = rawName.trim();
    if (!name || !targetList) return;
    setDraft('');
    setSearch('');
    addInput.current?.focus();
    try {
      await createTask.mutateAsync({ listId: targetList.id, name });
      setToast({ text: `Adicionada em ${targetList.name}` });
    } catch {
      // Devolve o texto, a menos que a próxima tarefa já esteja sendo digitada.
      setDraft((current) => current || name);
      setToast({ text: 'Não foi possível adicionar a tarefa.' });
    }
  };

  const toggleTask = async (task: Task) => {
    const completing = !isCompleted(task);
    setToast(completing ? { text: 'Tarefa concluída', undo: task } : { text: 'Tarefa reaberta' });
    try {
      await updateTask.mutateAsync({ taskId: task.id, data: { completed: completing } });
    } catch {
      setToast({ text: `Não foi possível ${completing ? 'concluir' : 'reabrir'} a tarefa.` });
    }
  };

  const undoCompletion = async (task: Task) => {
    setToast(null);
    try {
      await updateTask.mutateAsync({ taskId: task.id, data: { completed: false } });
    } catch {
      setToast({ text: 'Não foi possível reabrir a tarefa.' });
    }
  };

  const renderRow = (task: Task) => (
    <TaskRow
      key={task.id}
      task={task}
      listName={searching || !selected ? lists.find((l) => l.id === task.listId)?.name : undefined}
      open={swiped?.id === task.id ? swiped.side : null}
      onOpenChange={(side) => setSwiped(side ? { id: task.id, side } : null)}
      onToggle={() => toggleTask(task)}
      onEdit={() => setEditing(task)}
      onDelete={() => setDeleting(task)}
    />
  );

  const pills = [{ id: null, name: 'Todas', tasks }, ...lists.map((l) => ({
    id: l.id, name: l.name, tasks: tasks.filter((t) => t.listId === l.id),
  }))];

  const emptyMessage = () => {
    if (tasks.length === 0) {
      return { title: 'Nenhuma tarefa ainda', text: 'Digite no campo acima e tecle Enter. Data e observação podem ficar para depois.' };
    }
    return {
      title: selected ? `Nada pendente em ${selected.name}` : 'Nada pendente',
      text: 'As próximas tarefas adicionadas aparecem aqui.',
    };
  };

  return (
    <div>
      <header className="tasks-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
          <h1 style={{ fontSize: 16, margin: 0 }}>Tarefas</h1>
          <button
            className="btn btn-ghost mobile-only tasks-touch-icon"
            onClick={() => navigate('/')}
            aria-label="Ir para Finanças"
            style={{ marginRight: -10 }}
          >
            <i className="ph ph-wallet" />
          </button>
        </div>

        <div style={{ position: 'relative' }}>
          <i
            className="ph ph-magnifying-glass"
            style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-neutral-500)', pointerEvents: 'none' }}
          />
          <input
            className="input"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar tarefa"
            aria-label="Buscar tarefa em todas as listas"
            style={{ paddingLeft: 34, height: 40 }}
          />
        </div>

        {searching ? (
          <div role="status" style={{ display: 'flex', alignItems: 'center', minHeight: 44, marginTop: 4, fontSize: 12.5, color: 'var(--color-neutral-400)' }}>
            <span>
              <span style={{ color: 'var(--color-text)', fontWeight: 500 }}>
                {visible.length === 1 ? '1 resultado' : `${visible.length} resultados`}
              </span>
              {' em todas as listas'}
            </span>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', marginTop: 4 }}>
            <div className="mzs" role="group" aria-label="Filtrar por lista" style={{ display: 'flex', gap: 6, flex: '1 1 auto', minWidth: 0, overflowX: 'auto' }}>
              {pills.map((p) => {
                const active = p.id === (selected?.id ?? null);
                return (
                  <button key={p.id ?? 'all'} className="tasks-pill-hit" aria-pressed={active} onClick={() => setSelectedId(p.id)}>
                    <span className={active ? 'pill pill-active' : 'pill'}>
                      {p.name}
                      {ready && <span style={{ marginLeft: 5, fontWeight: 600 }}>{countPending(p.tasks)}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              className="btn btn-ghost tasks-touch-icon"
              onClick={() => setManagingLists(true)}
              disabled={!ready}
              aria-label="Gerenciar listas"
              style={{ marginRight: -10 }}
            >
              <i className="ph ph-sliders-horizontal" />
            </button>
          </div>
        )}

        <div style={{ position: 'relative', marginTop: 4 }}>
          <i
            className="ph ph-plus"
            style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-accent-400)', pointerEvents: 'none' }}
          />
          <input
            ref={addInput}
            className="input"
            type="text"
            enterKeyHint="done"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              // Enter que só confirma um acento/sugestão do teclado não envia.
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) addTask(draft);
            }}
            disabled={!targetList}
            placeholder="Adicionar tarefa"
            aria-label={targetList ? `Adicionar tarefa em ${targetList.name}` : 'Adicionar tarefa'}
            style={{ paddingLeft: 34, paddingRight: 112, height: 44, borderColor: 'var(--color-accent-700)' }}
          />
          {draft.trim() ? (
            <button
              className="btn btn-ghost"
              onClick={() => addTask(draft)}
              style={{ position: 'absolute', right: 0, top: 0, height: 44, padding: '0 13px' }}
            >
              Adicionar
            </button>
          ) : targetList && (
            <span
              className="text-truncate"
              aria-hidden
              style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', maxWidth: 96, fontSize: 12, color: 'var(--color-neutral-500)', pointerEvents: 'none' }}
            >
              em {targetList.name}
            </span>
          )}
        </div>
      </header>

      <div style={{ paddingTop: 8 }}>
        {isLoading ? (
          <div role="status" style={{ fontSize: 13, color: 'var(--color-neutral-500)', textAlign: 'center', padding: '24px 0' }}>Carregando…</div>
        ) : error ? (
          <div role="alert" style={{ textAlign: 'center', padding: '24px 0' }}>
            <div style={{ fontSize: 14, fontWeight: 500 }}>Não foi possível carregar as tarefas</div>
            <div style={{ fontSize: 13, color: 'var(--color-neutral-400)', marginTop: 6 }}>{error.message}</div>
            <button
              className="btn btn-secondary"
              onClick={() => {
                listsQuery.refetch();
                tasksQuery.refetch();
              }}
              style={{ marginTop: 14, minHeight: 44 }}
            >
              Tentar de novo
            </button>
          </div>
        ) : (
          <>
            {searching && visible.length === 0 && (
              <EmptyState
                title={`Nada encontrado para “${query}”`}
                text="A busca olha o nome das tarefas de todas as listas, inclusive as concluídas."
              >
                {targetList && (
                  <button className="btn btn-primary" onClick={() => addTask(query)} style={{ marginTop: 14, minHeight: 44 }}>
                    Adicionar como tarefa em {targetList.name}
                  </button>
                )}
              </EmptyState>
            )}
            {!searching && groups.length === 0 && <EmptyState {...emptyMessage()} />}

            {groups.map((g) => (
              <section key={g.key} style={{ marginBottom: 18 }}>
                <h2
                  className="section-kicker"
                  style={{ margin: 0, paddingBottom: 6, ...(g.late ? { color: 'var(--color-danger-300)', fontWeight: 600 } : { fontWeight: 400 }) }}
                >
                  {g.label} · {g.tasks.length}
                </h2>
                {g.tasks.map(renderRow)}
              </section>
            ))}

            {completed.length > 0 && (
              <section>
                <button
                  className="section-kicker"
                  // Na busca as concluídas ficam sempre à mostra.
                  disabled={searching}
                  onClick={() => setCompletedOpen((open) => !open)}
                  aria-expanded={showCompleted}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6, width: '100%', minHeight: 44, padding: 0, border: 0,
                    background: 'transparent', fontFamily: 'inherit', cursor: searching ? 'default' : 'pointer',
                  }}
                >
                  {!searching && <i className={showCompleted ? 'ph ph-caret-down' : 'ph ph-caret-right'} />}
                  Concluídas · {completed.length}
                </button>
                {showCompleted && completed.map(renderRow)}
              </section>
            )}
          </>
        )}
      </div>

      <div className="tasks-fab-bar">
        <button className="tasks-fab" onClick={() => addInput.current?.focus()} aria-label="Adicionar tarefa">
          <i className="ph ph-plus" />
        </button>
      </div>

      <div className="tasks-toast" role="status">
        {toast && (
          <div className="tasks-toast-box">
            {toast.text}
            {toast.undo && (
              <button className="btn btn-ghost" onClick={() => toast.undo && undoCompletion(toast.undo)} style={{ minHeight: 44, padding: '0 8px', marginRight: -8 }}>
                Desfazer
              </button>
            )}
          </div>
        )}
      </div>

      {managingLists && <TaskListsSheet lists={lists} tasks={tasks} onClose={() => setManagingLists(false)} />}
      {editing && (
        <TaskEditSheet
          key={editing.id}
          task={editing}
          lists={lists}
          onDelete={() => setDeleting(editing)}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmDeleteSheet
          title="Excluir tarefa"
          name={deleting.name}
          consequence="A tarefa some para todos da casa, e não dá para desfazer."
          onConfirm={async () => {
            await deleteTask.mutateAsync({ taskId: deleting.id });
            setDeleting(null);
            setEditing(null);
            setToast({ text: 'Tarefa excluída' });
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

function EmptyState({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div style={{ textAlign: 'center', padding: '36px 12px' }}>
      <div style={{ fontSize: 14, fontWeight: 500, overflowWrap: 'anywhere' }}>{title}</div>
      <div style={{ fontSize: 13, color: 'var(--color-neutral-400)', marginTop: 6 }}>{text}</div>
      {children}
    </div>
  );
}
