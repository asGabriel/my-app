/**
 * Saldo esperado em regime de caixa (pela data em que o dinheiro entrou ou
 * saiu, nunca pelo vencimento).
 *
 * Regras:
 * - O saldo zera todo mês: sem saldo conferido no mês, a base é R$ 0 no dia 1
 *   (a sobra do mês anterior entra como receita, lançada no mês novo).
 * - Um saldo conferido vale como fechamento do dia `checkDate`: pagamentos e
 *   receitas com data até `checkDate` já estão dentro dele; só o que tem data
 *   depois move o saldo esperado.
 */
import dayjs, { type Dayjs } from 'dayjs';
import type { BalanceCheck, Debt, Income, Payment } from '../api';
import { paymentTiming } from './monthEngine';

/** Diferença abaixo disso (em reais) conta como "tudo batendo". */
export const BALANCE_TOLERANCE = 1;

export interface AdvancePaymentItem {
  payment: Payment;
  debt: Debt;
  amount: number;
}

export interface ExpectedBalance {
  base: number;
  /** Data do saldo conferido usado como base; `null` = R$ 0 no dia 1 do mês. */
  baseDate: string | null;
  entrou: number;
  saiu: number;
  esperado: number;
  /** Pagamentos do período (depois da base) de dívidas que vencem em mês futuro. */
  antecipadas: number;
  itensAntecipados: AdvancePaymentItem[];
}

export type BalanceDiagnosisStatus = 'ok' | 'faltaSaida' | 'faltaEntrada';

export interface BalanceDiagnosis {
  check: BalanceCheck;
  /** O que o app esperava em `check.checkDate`, partindo do saldo anterior (ou de R$ 0 no dia 1). */
  esperado: number;
  /** `real − esperado`: negativo = saiu dinheiro sem registro; positivo = entrou sem registro. */
  diferenca: number;
  status: BalanceDiagnosisStatus;
}

/** Limite inferior (exclusivo) do período quando não há saldo anterior: o dia antes do dia 1. */
function periodFloor(today: Dayjs): string {
  return today.startOf('month').subtract(1, 'day').format('YYYY-MM-DD');
}

/** Datas `YYYY-MM-DD` comparam corretamente como string. */
function inWindow(date: string, afterExclusive: string, untilInclusive: string): boolean {
  return date > afterExclusive && date <= untilInclusive;
}

function sumIncomes(incomes: Income[], after: string, until: string): number {
  return incomes
    .filter((i) => inWindow(i.receivedDate, after, until))
    .reduce((sum, i) => sum + parseFloat(i.amount), 0);
}

function paymentsIn(payments: Payment[], after: string, until: string): Payment[] {
  return payments.filter((p) => inWindow(p.paymentDate, after, until));
}

/**
 * Saldo esperado hoje: `base + receitas − pagamentos` com data depois da base
 * e até hoje. `latest` deve ser do mês corrente (quem chama já filtra).
 */
export function computeExpectedBalance(
  latest: BalanceCheck | null | undefined,
  incomes: Income[],
  payments: Payment[],
  debtsById: Map<string, Debt>,
  today: Dayjs
): ExpectedBalance {
  const until = today.format('YYYY-MM-DD');
  const after = latest?.checkDate ?? periodFloor(today);
  const base = latest ? parseFloat(latest.amount) : 0;

  const entrou = sumIncomes(incomes, after, until);
  const period = paymentsIn(payments, after, until);
  const saiu = period.reduce((sum, p) => sum + parseFloat(p.amount), 0);

  const itensAntecipados: AdvancePaymentItem[] = [];
  for (const payment of period) {
    const debt = debtsById.get(payment.debtId);
    if (debt?.dueDate && paymentTiming(debt.dueDate, today.year(), today.month()) === 'antecipada') {
      itensAntecipados.push({ payment, debt, amount: parseFloat(payment.amount) });
    }
  }
  itensAntecipados.sort((a, b) => dayjs(a.debt.dueDate).diff(dayjs(b.debt.dueDate)));

  return {
    base,
    baseDate: latest?.checkDate ?? null,
    entrou,
    saiu,
    esperado: base + entrou - saiu,
    antecipadas: itensAntecipados.reduce((sum, i) => sum + i.amount, 0),
    itensAntecipados,
  };
}

/**
 * Compara o saldo conferido mais recente com o que era esperado nele, partindo
 * do anterior (ou de R$ 0 no dia 1). Recalcula sozinho conforme o que faltava
 * é lançado com data dentro do período.
 */
export function computeBalanceDiagnosis(
  latest: BalanceCheck,
  previous: BalanceCheck | null | undefined,
  incomes: Income[],
  payments: Payment[],
  today: Dayjs
): BalanceDiagnosis {
  const after = previous?.checkDate ?? periodFloor(today);
  const until = latest.checkDate;
  const base = previous ? parseFloat(previous.amount) : 0;

  const entrou = sumIncomes(incomes, after, until);
  const saiu = paymentsIn(payments, after, until).reduce((sum, p) => sum + parseFloat(p.amount), 0);
  const esperado = base + entrou - saiu;
  const diferenca = parseFloat(latest.amount) - esperado;

  const status: BalanceDiagnosisStatus =
    Math.abs(diferenca) < BALANCE_TOLERANCE ? 'ok' : diferenca < 0 ? 'faltaSaida' : 'faltaEntrada';

  return { check: latest, esperado, diferenca, status };
}
