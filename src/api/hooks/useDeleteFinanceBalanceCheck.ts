import { useMutation, useQueryClient } from '@tanstack/react-query';
import { financeRequest } from '../../services/api';

/** Exclui (soft delete) um saldo conferido; o anterior volta a ser a base. */
export function useDeleteFinanceBalanceCheck() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ balanceCheckId }: { balanceCheckId: string }) => {
      await financeRequest<void>(`/balance-check/${balanceCheckId}`, { method: 'DELETE' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finance', 'balance-check'] });
    },
  });
}
