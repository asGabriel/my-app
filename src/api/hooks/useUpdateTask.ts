import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tasksRequest } from '../../services/api';
import { schemas } from '../generated';
import type { Task, UpdateTaskRequest } from '../inferredTypes';

interface UpdateTaskParams {
  taskId: string;
  data: UpdateTaskRequest;
}

const TASKS_KEY = ['tasks', 'tasks'];

/** Como a tarefa fica depois da edição, antes de a API responder. */
function applyUpdate(task: Task, { completed, ...fields }: UpdateTaskRequest): Task {
  const updated = { ...task, ...fields };
  if (completed === undefined) return updated;
  return { ...updated, completedAt: completed ? new Date().toISOString() : null };
}

/** Edita, conclui ou reabre uma tarefa. A tela muda na hora e volta atrás se a API falhar. */
export function useUpdateTask() {
  const queryClient = useQueryClient();

  const replaceTask = (taskId: string, change: (task: Task) => Task) =>
    queryClient.setQueryData<Task[]>(TASKS_KEY, (tasks) => tasks?.map((t) => (t.id === taskId ? change(t) : t)));

  return useMutation({
    mutationFn: async ({ taskId, data }: UpdateTaskParams) => {
      const response = await tasksRequest<unknown>(`/task/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });

      return schemas.Task.parse(response);
    },
    onMutate: async ({ taskId, data }) => {
      // Uma busca em andamento traria a versão antiga por cima da edição.
      await queryClient.cancelQueries({ queryKey: TASKS_KEY });
      const previous = queryClient.getQueryData<Task[]>(TASKS_KEY)?.find((t) => t.id === taskId);
      replaceTask(taskId, (task) => applyUpdate(task, data));
      return { previous };
    },
    // Só esta tarefa volta atrás: outras podem ter mudado nesse meio-tempo.
    onError: (_error, { taskId }, context) => {
      const previous = context?.previous;
      if (previous) replaceTask(taskId, () => previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: TASKS_KEY }),
  });
}
