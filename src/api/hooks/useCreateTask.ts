import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tasksRequest } from '../../services/api';
import { schemas } from '../generated';
import type { CreateTaskRequest, Task } from '../inferredTypes';

export function useCreateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateTaskRequest) => {
      const response = await tasksRequest<unknown>('/task', {
        method: 'POST',
        body: JSON.stringify(data),
      });

      return schemas.Task.parse(response);
    },
    onSuccess: (task) => {
      // Aparece já, sem esperar a nova busca; a API também devolve as novas primeiro.
      queryClient.setQueryData<Task[]>(['tasks', 'tasks'], (tasks) => tasks && [task, ...tasks]);
      queryClient.invalidateQueries({ queryKey: ['tasks', 'tasks'] });
    },
  });
}
