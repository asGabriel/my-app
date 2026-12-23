import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import dayjs from 'dayjs';
import { schemas, useFinanceDebtParents, useFinanceDebts, useFinanceIncomes, useFinancePayments, type Debt, type Income, type Payment } from '../api';
import {
  buildMonthOccurrences,
  computeCashMovement,
  computeMonthTotals,
  computeOverdueBefore,
  monthKey,
  type CashMovement,
  type MonthTotals,
  type Occurrence,
} from './monthEngine';

const MONTHS_BACK_CHIP = 3;
const MONTHS_FORWARD_CHIP = 6;
/** Janela de busca — mais larga que os chips visíveis, para sobrar histórico
 * (tendência de 6 meses) e projeção a partir de qualquer mês selecionável. */
const FETCH_MONTHS_BACK = 12;
const FETCH_MONTHS_FORWARD = 12;

export const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const MESES_LONGOS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

export interface MonthOption {
  year: number;
  month0: number;
  isCurrent: boolean;
}

/** Agrupa pelo mês (`monthKey`) de uma data `YYYY-MM-DD`. */
function groupByMonth<T>(items: T[], dateOf: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const date = dayjs(dateOf(item));
    const key = monthKey(date.year(), date.month());
    const bucket = map.get(key);
    if (bucket) bucket.push(item);
    else map.set(key, [item]);
  }
  return map;
}

export type DetailState = { occurrence: Occurrence; year: number; month0: number };
export type PayState = { occurrence: Occurrence; year: number; month0: number };

interface FinanceMonthContextValue {
  months: MonthOption[];
  mi: number;
  setMi: (i: number) => void;
  selected: { year: number; month0: number };
  privado: boolean;
  togglePrivado: () => void;
  isLoading: boolean;
  /** Erro ao buscar débitos, receitas ou pagamentos (módulo `finance`). */
  isError: boolean;
  error: unknown;
  refetch: () => void;
  getOccurrences: (year: number, month0: number) => Occurrence[];
  getTotals: (year: number, month0: number) => MonthTotals;
  /** O mês está dentro da janela buscada? Fora dela `getTotals` devolve zeros. */
  hasMonth: (year: number, month0: number) => boolean;
  debtsById: Map<string, Debt>;
  detail: DetailState | null;
  openDetail: (occurrence: Occurrence, year: number, month0: number) => void;
  closeDetail: () => void;
  pay: PayState | null;
  openPay: (occurrence: Occurrence, year: number, month0: number) => void;
  closePay: () => void;
}

const FinanceMonthContext = createContext<FinanceMonthContextValue | null>(null);

export function FinanceMonthProvider({ children }: { children: ReactNode }) {
  const today = useMemo(() => dayjs(), []);
  const [mi, setMi] = useState(MONTHS_BACK_CHIP);
  const [privado, setPrivado] = useState(false);
  const [detail, setDetail] = useState<DetailState | null>(null);
  const [pay, setPay] = useState<PayState | null>(null);

  const months: MonthOption[] = useMemo(() => {
    const list: MonthOption[] = [];
    for (let i = -MONTHS_BACK_CHIP; i <= MONTHS_FORWARD_CHIP; i++) {
      const d = today.add(i, 'month');
      list.push({
        year: d.year(),
        month0: d.month(),
        isCurrent: i === 0,
      });
    }
    return list;
  }, [today]);

  const selected = months[mi] ?? months[MONTHS_BACK_CHIP];

  const windowStart = useMemo(() => today.startOf('month').subtract(FETCH_MONTHS_BACK, 'month'), [today]);
  const windowEnd = useMemo(() => today.startOf('month').add(FETCH_MONTHS_FORWARD, 'month').endOf('month'), [today]);
  const dateFilters = useMemo(
    () => ({ startDate: windowStart.format('YYYY-MM-DD'), endDate: windowEnd.format('YYYY-MM-DD') }),
    [windowStart, windowEnd]
  );

  // Débitos avulsos/recorrentes-materializados e parcelas (filhas) que vencem
  // na janela — numa única chamada, como já faz o resto do Controle Mensal
  // (ParcelasTab, DebtsTab). Com filtro de data o backend não devolve os pais
  // de parcelamento (due_date nulo neles), então eles vêm numa 2ª request.
  const monthFilters = useMemo(() => ({ includeChildren: true, ...dateFilters }), [dateFilters]);
  const { data: windowDebts, isLoading: isLoadingDebts, isError: isDebtsError, error: debtsError, refetch: refetchDebts } =
    useFinanceDebts(monthFilters);
  const {
    data: incomes, isLoading: isLoadingIncomes, isError: isIncomesError, error: incomesError, refetch: refetchIncomes,
  } = useFinanceIncomes(dateFilters);

  // Pela data do pagamento, não do vencimento: é o que saiu do caixa em cada mês.
  const {
    data: payments, isLoading: isLoadingPayments, isError: isPaymentsError, error: paymentsError, refetch: refetchPayments,
  } = useFinancePayments(dateFilters);

  // Contas vencidas antes da janela e ainda em aberto também pesam no mês atual.
  const olderOpenFilters = useMemo(
    () => ({
      includeChildren: true,
      statuses: [schemas.DebtStatus.enum.OPEN],
      endDate: windowStart.subtract(1, 'day').format('YYYY-MM-DD'),
    }),
    [windowStart]
  );
  const {
    data: olderOpenDebts, isLoading: isLoadingOlder, isError: isOlderError, error: olderError, refetch: refetchOlder,
  } = useFinanceDebts(olderOpenFilters);

  // Débitos pagos na janela mas que vencem fora dela: sem eles não dá para
  // dizer se o pagamento foi antecipado ou atrasado.
  const paidOutsideIds = useMemo(() => {
    if (!windowDebts || !payments) return [];
    const known = new Set(windowDebts.map((d) => d.id));
    return Array.from(new Set(payments.map((p) => p.debtId).filter((id) => !known.has(id)))).sort();
  }, [windowDebts, payments]);
  const paidOutsideFilters = useMemo(() => ({ ids: paidOutsideIds, includeChildren: true }), [paidOutsideIds]);
  const {
    data: paidOutsideDebts, isLoading: isLoadingPaidOutside, isError: isPaidOutsideError, error: paidOutsideError,
    refetch: refetchPaidOutside,
  } = useFinanceDebts(paidOutsideFilters, paidOutsideIds.length > 0);

  const loadedDebts = useMemo(() => {
    const map = new Map<string, Debt>();
    [windowDebts, olderOpenDebts, paidOutsideDebts].forEach((list) => list?.forEach((d) => map.set(d.id, d)));
    return Array.from(map.values());
  }, [windowDebts, olderOpenDebts, paidOutsideDebts]);

  const { parents } = useFinanceDebtParents(loadedDebts);

  const debtsById = useMemo(() => {
    const map = new Map<string, Debt>();
    loadedDebts.forEach((d) => map.set(d.id, d));
    parents?.forEach((d) => map.set(d.id, d));
    return map;
  }, [loadedDebts, parents]);

  const occurrencesByMonth = useMemo(() => {
    const map = new Map<string, Occurrence[]>();
    if (!windowDebts) return map;
    let cursor = windowStart;
    while (cursor.isBefore(windowEnd) || cursor.isSame(windowEnd, 'month')) {
      const key = monthKey(cursor.year(), cursor.month());
      map.set(
        key,
        buildMonthOccurrences(cursor.year(), cursor.month(), {
          debts: windowDebts,
          parentsById: debtsById,
        })
      );
      cursor = cursor.add(1, 'month');
    }
    return map;
  }, [windowDebts, debtsById, windowStart, windowEnd]);

  // Só o que entrou e saiu de fato: mês sem receita registrada tem renda zero,
  // sem projeção a partir de meses anteriores.
  const cashByMonth = useMemo(() => {
    const incomesByMonth = groupByMonth<Income>(incomes ?? [], (i) => i.receivedDate);
    const paymentsByMonth = groupByMonth<Payment>(payments ?? [], (p) => p.paymentDate);
    const map = new Map<string, CashMovement>();
    let cursor = windowStart;
    while (!cursor.isAfter(windowEnd, 'month')) {
      const key = monthKey(cursor.year(), cursor.month());
      map.set(
        key,
        computeCashMovement(
          incomesByMonth.get(key) ?? [], paymentsByMonth.get(key) ?? [], debtsById, cursor.year(), cursor.month()
        )
      );
      cursor = cursor.add(1, 'month');
    }
    return map;
  }, [incomes, payments, debtsById, windowStart, windowEnd]);

  const getOccurrences = (year: number, month0: number) => occurrencesByMonth.get(monthKey(year, month0)) ?? [];
  const getTotals = (year: number, month0: number) => {
    const occ = getOccurrences(year, month0);
    const cash = cashByMonth.get(monthKey(year, month0)) ?? computeCashMovement([], [], debtsById, year, month0);
    // Só o mês atual carrega o atraso: é agora que ele ainda precisa ser pago.
    const isCurrent = year === today.year() && month0 === today.month();
    return computeMonthTotals(occ, cash, isCurrent ? computeOverdueBefore(loadedDebts, year, month0) : 0);
  };

  const value: FinanceMonthContextValue = {
    months,
    mi,
    setMi,
    selected: { year: selected.year, month0: selected.month0 },
    privado,
    togglePrivado: () => setPrivado((p) => !p),
    isLoading: isLoadingDebts || isLoadingIncomes || isLoadingPayments || isLoadingOlder || isLoadingPaidOutside,
    isError: isDebtsError || isIncomesError || isPaymentsError || isOlderError || isPaidOutsideError,
    error: debtsError ?? incomesError ?? paymentsError ?? olderError ?? paidOutsideError,
    refetch: () => {
      void refetchDebts();
      void refetchIncomes();
      void refetchPayments();
      void refetchOlder();
      if (paidOutsideIds.length > 0) void refetchPaidOutside();
    },
    getOccurrences,
    getTotals,
    hasMonth: (year, month0) => occurrencesByMonth.has(monthKey(year, month0)),
    debtsById,
    detail,
    openDetail: (occurrence, year, month0) => setDetail({ occurrence, year, month0 }),
    closeDetail: () => setDetail(null),
    pay,
    openPay: (occurrence, year, month0) => setPay({ occurrence, year, month0 }),
    closePay: () => setPay(null),
  };

  return <FinanceMonthContext.Provider value={value}>{children}</FinanceMonthContext.Provider>;
}

export function useFinanceMonth() {
  const ctx = useContext(FinanceMonthContext);
  if (!ctx) throw new Error('useFinanceMonth must be used within a FinanceMonthProvider');
  return ctx;
}
