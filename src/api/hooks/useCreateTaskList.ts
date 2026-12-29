import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tasksRequest } from '../../services/api';
import { schemas } from '../generated';
import type { CreateTaskListRequest } from '../inferredTypes';

export function useCreateTaskList() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateTaskListRequest) => {
      const response = await tasksRequest<unknown>('/list', {
        method: 'POST',
        body: JSON.stringify(data),
      });

      return schemas.TaskList.parse(response);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', 'lists'] });
    },
  });
}
