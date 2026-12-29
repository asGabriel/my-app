import { useQuery } from '@tanstack/react-query';
import { tasksRequest } from '../../services/api';
import { schemas } from '../generated';

/** A lista padrão ("Geral") vem primeiro; a API a cria no primeiro acesso. */
export function useTaskLists() {
  return useQuery({
    queryKey: ['tasks', 'lists'],
    queryFn: async () => {
      const data = await tasksRequest<unknown>('/list');

      return schemas.TaskList.array().parse(data);
    },
    // Compartilhadas com a casa: ao voltar ao app, busca o que os outros mudaram.
    refetchOnWindowFocus: 'always',
  });
}
