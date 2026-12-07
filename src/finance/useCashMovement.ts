import dayjs from 'dayjs';
import { useMemo } from 'react';
import { useFinanceDebts, useFinanceIncomes, useFinancePayments, type Debt } from '../api';
import { useFinanceMonth } from './FinanceMonthContext';
import { computeCashMovement, type CashMovement } from './monthEngine';

/**
 * Movimento do mês corrente, do dia 1 até hoje (ver `computeCashMovement`).
 * Os débitos dos pagamentos vêm do `FinanceMonthContext`; os que caem fora da
 * janela buscada lá (ex.: conta antecipada de muitos meses à frente) são
 * buscados aqui por id, para classificar o pagamento pelo vencimento.
 */
export function useCashMovement(enabled: boolean): CashMovement | null {
  const { debtsById } = useFinanceMonth();

  // Recalculado a cada render: com a tela aberta de um dia para o outro, o
  // período acompanha a data (a query key muda junto).
  const now = dayjs();
  const startDate = now.startOf('month').format('YYYY-MM-DD');
  const endDate = now.format('YYYY-MM-DD');
  const filters = useMemo(() => ({ startDate, endDate }), [startDate, endDate]);

  const { data: incomes } = useFinanceIncomes(filters, enabled);
  const { data: payments } = useFinancePayments(filters, enabled);

  const missingIds = useMemo(
    () => Array.from(new Set((payments ?? []).map((p) => p.debtId).filter((id) => !debtsById.has(id)))).sort(),
    [payments, debtsById]
  );
  const missingFilters = useMemo(() => ({ ids: missingIds, includeChildren: true }), [missingIds]);
  const { data: missingDebts, isLoading: isLoadingMissing } = useFinanceDebts(
    missingFilters,
    enabled && missingIds.length > 0
  );

  return useMemo(() => {
    if (!incomes || !payments || (missingIds.length > 0 && isLoadingMissing)) return null;
    const allDebts = new Map<string, Debt>(debtsById);
    missingDebts?.forEach((d) => allDebts.set(d.id, d));
    return computeCashMovement(incomes, payments, allDebts, now.year(), now.month());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomes, payments, debtsById, missingDebts, missingIds.length, isLoadingMissing, startDate]);
}
