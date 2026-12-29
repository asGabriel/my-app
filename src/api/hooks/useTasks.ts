import { useQuery } from '@tanstack/react-query';
import { tasksRequest } from '../../services/api';
import { schemas } from '../generated';

/** Todas as tarefas, pendentes e concluídas, das mais novas para as mais antigas. */
export function useTasks() {
  return useQuery({
    queryKey: ['tasks', 'tasks'],
    queryFn: async () => {
      const data = await tasksRequest<unknown>('/task');

      return schemas.Task.array().parse(data);
    },
    // Compartilhadas com a casa: ao voltar ao app, busca o que os outros mudaram.
    refetchOnWindowFocus: 'always',
  });
}
