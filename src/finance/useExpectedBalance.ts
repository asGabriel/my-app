import dayjs from 'dayjs';
import { useMemo } from 'react';
import { useFinanceBalanceCheck, useFinanceDebts, useFinanceIncomes, useFinancePayments, type BalanceCheck, type Debt } from '../api';
import { computeBalanceDiagnosis, computeExpectedBalance, type BalanceDiagnosis, type ExpectedBalance } from './balanceEngine';
import { useFinanceMonth } from './FinanceMonthContext';

export interface ExpectedBalanceState {
  expected: ExpectedBalance;
  /** Diagnóstico do saldo conferido mais recente do mês; `null` sem saldo no mês. */
  diagnosis: BalanceDiagnosis | null;
  latest: BalanceCheck | null;
}

/**
 * Saldo esperado hoje no mês corrente (ver `balanceEngine`). Busca o saldo
 * conferido do mês e as receitas/pagamentos do dia 1 até hoje. Os débitos dos
 * pagamentos vêm do `FinanceMonthContext`; os que caem fora da janela buscada
 * lá (ex.: conta antecipada de muitos meses à frente) são buscados aqui por
 * id, para identificar as antecipadas.
 */
export function useExpectedBalance(enabled: boolean): ExpectedBalanceState | null {
  const { debtsById } = useFinanceMonth();

  // Recalculado a cada render: com a tela aberta de um dia para o outro, o
  // período acompanha a data (a query key muda junto).
  const now = dayjs();
  const startDate = now.startOf('month').format('YYYY-MM-DD');
  const endDate = now.format('YYYY-MM-DD');
  const filters = useMemo(() => ({ startDate, endDate }), [startDate, endDate]);

  const { data: snapshot } = useFinanceBalanceCheck(startDate, enabled);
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
    if (!snapshot || !incomes || !payments || (missingIds.length > 0 && isLoadingMissing)) return null;
    const allDebts = new Map<string, Debt>(debtsById);
    missingDebts?.forEach((d) => allDebts.set(d.id, d));

    const latest = snapshot.latest ?? null;
    return {
      expected: computeExpectedBalance(latest, incomes, payments, allDebts, now),
      diagnosis: latest ? computeBalanceDiagnosis(latest, snapshot.previous, incomes, payments, now) : null,
      latest,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot, incomes, payments, debtsById, missingDebts, missingIds.length, isLoadingMissing, startDate, endDate]);
}
