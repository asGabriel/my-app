/**
 * Motor de cálculo do "Controle Mensal" — deriva, a partir dos dados reais da
 * API (Debt, Income), a mesma visão de regime de caixa mensal do protótipo
 * Claude Design ("Controle Mensal v2"): quanto sai/saiu da conta em cada mês,
 * quebra por tipo (fixo/variável/parcelado), por categoria, e projeção dos
 * próximos meses.
 *
 * As ocorrências do mês são só os `Debt` reais (avulsos e parcelas) do módulo
 * `finance` (rust-api), via `useFinanceDebts` — débitos mensais fixos são
 * criados no backend por rotina própria, então nada é projetado aqui a partir
 * de regra de recorrência. A renda do mês soma os `Income` reais (via
 * `useFinanceIncomes`) pelo mês de `receivedDate`.
 *
 * Duas leituras convivem em `MonthTotals`: a composição do mês (total, fixos,
 * variáveis, parcelas) é pelo vencimento; o que saiu e o livre são pelo caixa,
 * pela data do pagamento (`Payment`).
 *
 * Limitações conhecidas do modelo de dados (ver rust-api):
 * - O módulo `finance` não tem instrumento financeiro (cartão/conta) — nem
 *   na dívida nem no pagamento. Por isso não há aqui um agrupamento "fatura
 *   do cartão" como no protótipo: cada débito/parcela aparece como seu
 *   próprio lançamento.
 * - A dívida-pai de um parcelamento nunca vira ocorrência — só as parcelas,
 *   que são as pagáveis (`POST /finance/payment`).
 */
import dayjs from 'dayjs';
import { schemas, type Debt, type Income, type Payment } from '../api';
import type { DebtCategory } from '../utils/constants';
import { debtAmounts, installmentCountOf, isInstallment, isInstallmentParent, isSettled, parentOf } from './debt';

export type OccKind = 'fixo' | 'variavel' | 'parcelado';

export const KIND_LABELS: Record<OccKind, string> = {
  fixo: 'recorrente fixo',
  variavel: 'recorrente variável',
  parcelado: 'parcelado',
};

export interface Occurrence {
  /** Estável dentro do mês; usado como React key. */
  key: string;
  kind: OccKind;
  name: string;
  category: DebtCategory;
  amount: number;
  paidAmount: number;
  isPaid: boolean;
  dueDay: number;
  debtId: string;
  installmentId?: number;
  installmentCount?: number;
}

export interface MonthTotals {
  /** Tudo que vence no mês, pago ou não. */
  total: number;
  fixos: number;
  variaveis: number;
  parcelas: number;
  nFix: number;
  nVar: number;
  nParc: number;
  /** Pago dentro do mês, seja qual for o vencimento da conta. */
  saiu: number;
  /** Parte de `saiu` de contas que vencem em meses seguintes. */
  antecipadas: number;
  /** Parte de `saiu` de contas que venceram em meses anteriores. */
  atrasadas: number;
  /** O que falta pagar das contas que vencem no mês. */
  vaiSair: number;
  /** Saldo em aberto de contas vencidas em meses anteriores (só no mês atual). */
  emAtraso: number;
  /** `saiu + vaiSair + emAtraso`: tudo que sai do caixa do mês. */
  comprometido: number;
  renda: number;
  /** `renda - comprometido`. Não soma o saldo inicial da conta. */
  livre: number;
}

export function monthKey(year: number, month0: number): string {
  return `${year}-${String(month0 + 1).padStart(2, '0')}`;
}

export function monthIndex(year: number, month0: number): number {
  return year * 12 + month0;
}

function toCategory(value: string | undefined | null): DebtCategory {
  const parsed = schemas.DebtCategory.safeParse(value);
  return parsed.success ? parsed.data : schemas.DebtCategory.enum.UNKNOWN;
}

function isDueIn(dueDate: string | null | undefined, year: number, month0: number): boolean {
  if (!dueDate) return false;
  const due = dayjs(dueDate);
  return due.year() === year && due.month() === month0;
}

/**
 * Ocorrência de um débito real — comum ou parcela (`parent` = pai do
 * parcelamento, de onde vem a contagem de parcelas). Base das ocorrências do
 * mês e também de quem parte de um `Debt` para abrir o `PaySheet` (DebtsTab).
 */
export function occurrenceFromDebt(d: Debt, parent?: Debt): Occurrence {
  const installment = isInstallment(d);
  const kind: OccKind = installment ? 'parcelado' : d.expenseType === schemas.ExpenseType.enum.FIXED ? 'fixo' : 'variavel';
  const { total, paid } = debtAmounts(d);
  return {
    key: `debt-${d.id}`,
    kind,
    name: d.description,
    category: toCategory(d.category),
    amount: total,
    paidAmount: paid,
    isPaid: isSettled(d),
    dueDay: dayjs(d.dueDate).date(),
    debtId: d.id,
    ...(installment && {
      installmentId: d.installmentNumber ?? undefined,
      installmentCount: installmentCountOf(d, parent),
    }),
  };
}

/**
 * Débitos avulsos/recorrentes-materializados que caem no mês — dívidas de
 * nível-topo (sem `parentId`) e sem parcelamento. As filhas de um
 * parcelamento (`parentId` preenchido) são tratadas à parte, em
 * `occurrencesFromInstallments`.
 */
function occurrencesFromDebts(debts: Debt[], year: number, month0: number): Occurrence[] {
  return debts
    .filter((d) => !isInstallment(d) && !isInstallmentParent(d))
    .filter((d) => isDueIn(d.dueDate, year, month0))
    .map((d) => occurrenceFromDebt(d));
}

/**
 * Parcelas (dívidas-filhas, `parentId` preenchido) que vencem no mês. Uma
 * filha copia description/categoria do pai na criação (ver rust-api
 * `Debt::generate_installment_children`), mas o total de parcelas vem do
 * pai (ver `installmentCountOf`). Só o pai sabe também o total ainda em aberto
 * do parcelamento inteiro (`remainingAmount`), consultado à parte quando
 * necessário (ver `DetailSheet`).
 */
function occurrencesFromInstallments(
  children: Debt[],
  parentsById: Map<string, Debt>,
  year: number,
  month0: number
): Occurrence[] {
  return children
    .filter((d) => isDueIn(d.dueDate, year, month0))
    .map((d) => occurrenceFromDebt(d, parentOf(d, parentsById)));
}

export function buildMonthOccurrences(
  year: number,
  month0: number,
  data: { debts: Debt[]; parentsById: Map<string, Debt> }
): Occurrence[] {
  const singles = data.debts.filter((d) => !isInstallment(d));
  const children = data.debts.filter(isInstallment);

  const fromDebts = occurrencesFromDebts(singles, year, month0);
  const fromInstallments = occurrencesFromInstallments(children, data.parentsById, year, month0);

  return [...fromDebts, ...fromInstallments].sort((a, b) => a.dueDay - b.dueDay);
}

/** Saldo em aberto das contas pagáveis que venceram antes do mês. */
export function computeOverdueBefore(debts: Debt[], year: number, month0: number): number {
  const monthStart = dayjs(new Date(year, month0, 1));
  return debts
    .filter((d) => !isInstallmentParent(d) && !isSettled(d))
    .filter((d) => !!d.dueDate && dayjs(d.dueDate).isBefore(monthStart, 'day'))
    .reduce((sum, d) => sum + debtAmounts(d).remaining, 0);
}

/**
 * Onde um pagamento cai em relação ao mês em que foi feito, pelo vencimento
 * do débito pago: do próprio mês, antecipado (vence depois) ou atrasado
 * (venceu antes).
 */
export type PaymentTiming = 'doMes' | 'antecipada' | 'atrasada';

export function paymentTiming(debtDueDate: string, year: number, month0: number): PaymentTiming {
  const due = dayjs(debtDueDate);
  const diff = monthIndex(due.year(), due.month()) - monthIndex(year, month0);
  if (diff > 0) return 'antecipada';
  if (diff < 0) return 'atrasada';
  return 'doMes';
}

/** O que entrou e saiu do caixa num mês, pela data do dinheiro. */
export interface CashMovement {
  entrou: number;
  /** Tudo que foi pago no mês, seja qual for o vencimento. */
  saiu: number;
  /** Parte de `saiu` de contas que vencem em meses seguintes. */
  antecipadas: number;
  /** Parte de `saiu` de contas que venceram em meses anteriores. */
  atrasadas: number;
}

/**
 * Movimento em regime de caixa do mês (`year`/`month0`): o que entrou
 * (`Income`) e o que foi pago (`Payment`, pela data do pagamento — não pelo
 * vencimento). Quem chama já filtra as listas pelo período desejado.
 */
export function computeCashMovement(
  incomes: Income[],
  payments: Payment[],
  debtsById: Map<string, Debt>,
  year: number,
  month0: number
): CashMovement {
  const m: CashMovement = {
    entrou: incomes.reduce((sum, i) => sum + parseFloat(i.amount), 0),
    saiu: 0, antecipadas: 0, atrasadas: 0,
  };

  for (const payment of payments) {
    const amount = parseFloat(payment.amount);
    m.saiu += amount;

    const dueDate = debtsById.get(payment.debtId)?.dueDate;
    if (!dueDate) continue;
    const timing = paymentTiming(dueDate, year, month0);
    if (timing === 'antecipada') m.antecipadas += amount;
    else if (timing === 'atrasada') m.atrasadas += amount;
  }
  return m;
}

/** `cash` é o movimento do mês inteiro; `emAtraso`, o de `computeOverdueBefore`. */
export function computeMonthTotals(
  occurrences: Occurrence[],
  cash: CashMovement,
  emAtraso: number
): MonthTotals {
  const t: MonthTotals = {
    total: 0, fixos: 0, variaveis: 0, parcelas: 0,
    nFix: 0, nVar: 0, nParc: 0,
    saiu: cash.saiu, antecipadas: cash.antecipadas, atrasadas: cash.atrasadas,
    vaiSair: 0, emAtraso, comprometido: 0, renda: cash.entrou, livre: 0,
  };
  for (const o of occurrences) {
    t.total += o.amount;
    if (o.kind === 'fixo') { t.fixos += o.amount; t.nFix++; }
    else if (o.kind === 'variavel') { t.variaveis += o.amount; t.nVar++; }
    else { t.parcelas += o.amount; t.nParc++; }
    t.vaiSair += Math.max(0, o.amount - o.paidAmount);
  }
  t.comprometido = t.saiu + t.vaiSair + t.emAtraso;
  t.livre = t.renda - t.comprometido;
  return t;
}

export interface CategorySlice {
  category: DebtCategory;
  amount: number;
  /** Tamanho da barra: relativo à maior categoria do mês (0–100). */
  pct: number;
  /** Fatia do total do mês (0–100). */
  share: number;
  /** Lançamentos do mês na categoria, por vencimento. */
  items: Occurrence[];
}

/** Todas as categorias com lançamento no mês, da maior para a menor. */
export function computeCategoryBreakdown(occurrences: Occurrence[]): CategorySlice[] {
  const map = new Map<DebtCategory, Occurrence[]>();
  for (const o of occurrences) map.set(o.category, [...(map.get(o.category) ?? []), o]);
  const amounts = Array.from(map.entries()).map(([category, items]) => ({
    category,
    items,
    amount: items.reduce((s, o) => s + o.amount, 0),
  }));
  const max = Math.max(1, ...amounts.map((c) => c.amount));
  const total = amounts.reduce((s, c) => s + c.amount, 0);
  return amounts
    .map((c) => ({
      ...c,
      pct: Math.round((c.amount / max) * 100),
      share: total > 0 ? Math.round((c.amount / total) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface MixSlice {
  kind: OccKind;
  label: string;
  amount: number;
  count: number;
  pct: number;
}

export const MIX_LABELS: Record<OccKind, string> = { fixo: 'Fixos', variavel: 'Variáveis', parcelado: 'Parcelas' };

export function computeMix(totals: MonthTotals): MixSlice[] {
  const raw: [OccKind, number, number][] = [
    ['fixo', totals.fixos, totals.nFix],
    ['variavel', totals.variaveis, totals.nVar],
    ['parcelado', totals.parcelas, totals.nParc],
  ];
  return raw
    .filter(([, v]) => v > 0)
    .map(([kind, amount, count]) => ({
      kind,
      label: MIX_LABELS[kind],
      amount,
      count,
      pct: totals.total > 0 ? Math.round((amount / totals.total) * 100) : 0,
    }));
}
