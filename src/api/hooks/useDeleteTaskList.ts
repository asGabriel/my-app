import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tasksRequest } from '../../services/api';

/** Exclui uma lista; o backend move as tarefas dela para a lista padrão. */
export function useDeleteTaskList() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ listId }: { listId: string }) => {
      await tasksRequest<void>(`/list/${listId}`, { method: 'DELETE' });
    },
    // Listas e tarefas: o `listId` das tarefas movidas também mudou.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks'] }),
  });
}
