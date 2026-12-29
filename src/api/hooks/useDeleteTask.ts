import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tasksRequest } from '../../services/api';

/** Exclui uma tarefa definitivamente. */
export function useDeleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ taskId }: { taskId: string }) => {
      await tasksRequest<void>(`/task/${taskId}`, { method: 'DELETE' });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks', 'tasks'] }),
  });
}
