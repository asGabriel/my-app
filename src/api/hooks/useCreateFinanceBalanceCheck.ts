import { useMutation, useQueryClient } from '@tanstack/react-query';
import { financeRequest } from '../../services/api';
import { schemas } from '../generated';
import type { CreateBalanceCheckRequest } from '../inferredTypes';

/** Registra um saldo conferido — sempre um registro novo (histórico). */
export function useCreateFinanceBalanceCheck() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateBalanceCheckRequest) => {
      const response = await financeRequest<unknown>('/balance-check', {
        method: 'POST',
        body: JSON.stringify(data),
      });

      return schemas.BalanceCheck.parse(response);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finance', 'balance-check'] });
    },
  });
}
