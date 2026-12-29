import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tasksRequest } from '../../services/api';
import { schemas } from '../generated';
import type { UpdateTaskListRequest } from '../inferredTypes';

interface UpdateTaskListParams {
  listId: string;
  data: UpdateTaskListRequest;
}

export function useUpdateTaskList() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ listId, data }: UpdateTaskListParams) => {
      const response = await tasksRequest<unknown>(`/list/${listId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });

      return schemas.TaskList.parse(response);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', 'lists'] });
    },
  });
}
