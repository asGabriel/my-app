import { useQuery } from '@tanstack/react-query';
import { financeRequest } from '../../services/api';
import { schemas } from '../generated';

/** Saldo conferido mais recente e o anterior, com `checkDate >= startDate`. */
export function useFinanceBalanceCheck(startDate: string, enabled = true) {
  return useQuery({
    queryKey: ['finance', 'balance-check', startDate],
    queryFn: async () => {
      const data = await financeRequest<unknown>(
        `/balance-check/latest?startDate=${encodeURIComponent(startDate)}`
      );

      return schemas.BalanceCheckSnapshot.parse(data);
    },
    enabled,
  });
}
