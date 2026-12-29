import dayjs from 'dayjs';
import { useMemo, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';
import { useFinanceLists, type Debt } from '../../api';
import { useAuth } from '../../contexts/AuthContext';
import { DebtDeleteSheet } from '../../components/DebtDeleteSheet';
import { DebtEditSheet } from '../../components/DebtEditSheet';
import { IncomesSheet } from '../../components/IncomesSheet';
import { AntecipadasSheet } from '../../components/AntecipadasSheet';
import { BalanceCheckSheet } from '../../components/BalanceCheckSheet';
import { SwipeableRow, type SwipeSide } from '../../components/SwipeableRow';
import { TasksShortcut } from '../../components/TasksShortcut';
import { parentOf } from '../../finance/debt';
import { debtSwipeActions } from '../../finance/debtSwipeActions';
import { useFinanceMonth, MESES_LONGOS } from '../../finance/FinanceMonthContext';
import { money, short } from '../../finance/format';
import { categoryIcon } from '../../finance/categoryIcon';
import type { AdvancePaymentItem } from '../../finance/balanceEngine';
import { KIND_LABELS, type Occurrence } from '../../finance/monthEngine';
import { useExpectedBalance } from '../../finance/useExpectedBalance';
import { MonthStepper } from './MonthStepper';

interface OccGroup {
  label: string;
  items: Occurrence[];
  sum: number;
  /** Grupo do que já foi pago — começa recolhido, o foco é o que falta. */
  paid: boolean;
  /** Grupo do que venceu e não foi pago — título e linhas em tom de alerta. */
  late: boolean;
}

/** Itens mostrados num grupo aberto antes do "Ver mais". */
const GROUP_PREVIEW = 5;

/** O que falta pagar vem primeiro (o que venceu no topo); o que já foi pago
 * fica por último, recolhido. */
function groupOccurrences(occurrences: Occurrence[], isNow: boolean, isPast: boolean, todayDate: number): OccGroup[] {
  const sum = (items: Occurrence[]) => items.reduce((s, o) => s + o.amount, 0);
  const group = (label: string, items: Occurrence[], flags: { paid?: boolean; late?: boolean } = {}): OccGroup => ({
    label, items, sum: sum(items), paid: flags.paid ?? false, late: flags.late ?? false,
  });

  const paid = occurrences.filter((o) => o.isPaid);
  const unpaid = occurrences.filter((o) => !o.isPaid);
  const groups: OccGroup[] = [];

  if (isNow) {
    groups.push(
      group('Vencidas', unpaid.filter((o) => o.dueDay < todayDate), { late: true }),
      group('Nos próximos 7 dias', unpaid.filter((o) => o.dueDay >= todayDate && o.dueDay <= todayDate + 7)),
      group('Depois neste mês', unpaid.filter((o) => o.dueDay > todayDate + 7)),
      group('Já saiu da conta', paid, { paid: true }),
    );
  } else {
    groups.push(
      group(isPast ? 'Em atraso' : 'Programado', unpaid, { late: isPast }),
      group('Pago', paid, { paid: true }),
    );
  }
  return groups.filter((g) => g.items.length > 0);
}

/** "de janeiro" quando todas as antecipadas vencem no mesmo mês, senão "de meses seguintes". */
function antecipadasDe(items: AdvancePaymentItem[]): string {
  const meses = new Set(items.map((i) => dayjs(i.debt.dueDate).format('YYYY-MM')));
  if (meses.size !== 1) return 'de meses seguintes';
  return `de ${MESES_LONGOS[dayjs(items[0].debt.dueDate).month()]}`;
}

interface OccRowProps {
  occurrence: Occurrence;
  /** Dias de atraso, quando a ocorrência venceu e não foi paga. */
  daysLate: number | null;
  open: SwipeSide | null;
  onOpenChange: (side: SwipeSide | null) => void;
  onPay: () => void;
  onTap: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** Tocar abre o detalhe; deslizar mostra as ações do débito. */
function OccRow({ occurrence, daysLate, open, onOpenChange, onPay, onTap, onEdit, onDelete }: OccRowProps) {
  const { privado } = useFinanceMonth();
  const o = occurrence;
  const canPay = !o.isPaid;
  const { startActions, endActions } = debtSwipeActions({ canPay, onPay, onEdit, onDelete });
  const parcial = !o.isPaid && o.paidAmount > 0.01;
  const tag = parcial
    ? `falta ${short(o.amount - o.paidAmount, privado)}`
    : o.installmentId
      ? `${o.installmentId}/${o.installmentCount}`
      : o.isPaid
        ? 'pago'
        : 'a pagar';
  const tagColor = parcial || o.installmentId ? 'var(--color-accent-300)' : 'var(--color-neutral-500)';

  return (
    <SwipeableRow startActions={startActions} endActions={endActions} open={open} onOpenChange={onOpenChange}>
      <div
        onClick={onTap}
        style={{
          display: 'grid',
          gridTemplateColumns: '34px minmax(0, 1fr) auto',
          gap: 12,
          alignItems: 'center',
          padding: '11px 0',
          cursor: 'pointer',
          opacity: o.isPaid ? 0.55 : 1,
        }}
      >
        <div className="avatar-icon" style={{ width: 34, height: 34, fontSize: 16 }}>
          <i className={categoryIcon(o.category)} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {o.name}
          </div>
          {daysLate !== null ? (
            <div style={{ fontSize: 11.5, color: 'var(--color-danger-300)', fontWeight: 500, marginTop: 2 }}>
              venceu dia {o.dueDay} · {daysLate === 1 ? '1 dia' : `${daysLate} dias`} de atraso
            </div>
          ) : (
            <div style={{ fontSize: 11.5, color: 'var(--color-neutral-500)', marginTop: 2 }}>
              dia {o.dueDay} · {KIND_LABELS[o.kind]}
            </div>
          )}
        </div>
        <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: 8 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 500, letterSpacing: '-0.01em' }}>{money(o.amount, privado)}</div>
            <div style={{ fontSize: 11, color: tagColor, marginTop: 2 }}>{tag}</div>
          </div>
          <i className="ph ph-caret-right" style={{ fontSize: 14, color: 'var(--color-neutral-500)' }} />
        </div>
      </div>
    </SwipeableRow>
  );
}

export function MesTab() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const {
    selected, getOccurrences, getTotals, privado, togglePrivado, openDetail, openPay, debtsById, isLoading, isError, error, refetch,
  } = useFinanceMonth();
  const { year, month0 } = selected;
  const { data: lists } = useFinanceLists();
  // Uma linha com ações à mostra por vez: abrir outra fecha a anterior.
  const [swiped, setSwiped] = useState<{ key: string; side: SwipeSide } | null>(null);
  const [editing, setEditing] = useState<Debt | null>(null);
  const [deleting, setDeleting] = useState<Debt | null>(null);
  const [showIncomes, setShowIncomes] = useState(false);
  const [showBalanceCheck, setShowBalanceCheck] = useState(false);
  const [showAntecipadas, setShowAntecipadas] = useState(false);
  // Por grupo (label): aberto/fechado escolhido pelo usuário e "ver mais" —
  // sem escolha, o grupo de pagos começa fechado e os outros abertos.
  const [groupOpen, setGroupOpen] = useState<Record<string, boolean>>({});
  const [groupShowAll, setGroupShowAll] = useState<Record<string, boolean>>({});
  const debtOf = (o: Occurrence) => debtsById.get(o.debtId);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const today = dayjs();
  const monthIdx = year * 12 + month0;
  const todayIdx = today.year() * 12 + today.month();
  const isNow = monthIdx === todayIdx;
  const isPast = monthIdx < todayIdx;

  // Saldo esperado hoje (soma das contas): base conferida + o que entrou − o
  // que saiu depois dela, pela data do dinheiro. Só no mês atual.
  const saldo = useExpectedBalance(isNow);

  const occurrences = getOccurrences(year, month0);
  const totals = getTotals(year, month0);

  const groups = useMemo(
    () => groupOccurrences(occurrences, isNow, isPast, today.date()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [occurrences, isNow, isPast]
  );

  const pctSaiu = totals.renda > 0 ? Math.min(100, Math.round((totals.saiu / totals.renda) * 100)) : 0;
  const pctAtraso = totals.renda > 0 ? Math.min(100 - pctSaiu, Math.round((totals.emAtraso / totals.renda) * 100)) : 0;
  const pctVaiSair = totals.renda > 0 ? Math.min(100 - pctSaiu - pctAtraso, Math.round((totals.vaiSair / totals.renda) * 100)) : 0;
  const pctParcelasRenda = totals.renda > 0 ? Math.round((totals.parcelas / totals.renda) * 100) : 0;

  const alerta = useMemo(() => {
    if (totals.renda <= 0) {
      return {
        icon: 'ph ph-warning-circle',
        text: `Nenhuma receita registrada em ${MESES_LONGOS[month0]} — sem ela o livre fica no negativo. Toque em Renda para registrar o que entrou.`,
      };
    }
    if (totals.livre < 0) {
      return {
        icon: 'ph ph-warning-circle',
        text: `Este mês as saídas passam o que entra em ${short(-totals.livre, privado)}. Vale olhar com calma antes de assumir algo novo.`,
      };
    }
    if (pctParcelasRenda > 30) {
      return {
        icon: 'ph ph-warning-circle',
        text: `Suas parcelas ocupam ${pctParcelasRenda}% do que entra — acima dos 30% que costumam caber com folga.`,
      };
    }
    return null;
  }, [totals, pctParcelasRenda, privado, month0]);

  const daysInMonth = dayjs(new Date(year, month0, 1)).daysInMonth();

  const daysLateOf = (o: Occurrence) =>
    Math.max(1, today.startOf('day').diff(dayjs(new Date(year, month0, o.dueDay)), 'day'));

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="avatar-icon" style={{ width: 34, height: 34, fontSize: 14, fontWeight: 500, background: 'var(--color-accent-900)' }}>
            {(user?.name ?? 'U').charAt(0).toUpperCase()}
          </div>
          <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 500, fontSize: 16 }}>
            Oi, {user?.name?.split(' ')[0] ?? 'você'}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <TasksShortcut />
          <button
            className="btn btn-ghost btn-icon"
            onClick={togglePrivado}
            aria-label={privado ? 'Mostrar valores' : 'Ocultar valores'}
            style={{ width: 34, height: 34, fontSize: 16 }}
          >
            <i className={privado ? 'ph ph-eye-slash' : 'ph ph-eye'} />
          </button>
          {/* Só no mobile — no desktop "Sair" já está na sidebar "Controle". */}
          <button
            className="btn btn-ghost btn-icon mobile-only"
            onClick={handleLogout}
            aria-label="Sair"
            style={{ width: 34, height: 34, fontSize: 16 }}
          >
            <i className="ph ph-sign-out" />
          </button>
        </div>
      </div>

      <div style={{ marginTop: 16 }}>
        <MonthStepper />
      </div>

      <div style={{ padding: '20px 0 0' }}>
        <div className="section-kicker">
          Livre até {daysInMonth} de {MESES_LONGOS[month0]}
        </div>
        <div
          style={{
            fontFamily: 'var(--font-heading)', fontWeight: 500, fontSize: 40, letterSpacing: '-0.03em',
            lineHeight: 1.1, marginTop: 6, color: totals.livre < 0 ? 'var(--color-danger-300)' : 'var(--color-text)',
          }}
        >
          {money(totals.livre, privado)}
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--color-neutral-400)', marginTop: 8, lineHeight: 1.45 }}>
          De {short(totals.renda, privado)} que entram, {short(totals.comprometido, privado)} já têm destino neste mês.
        </div>
      </div>

      <div style={{ marginTop: 18, height: 8, borderRadius: 999, background: 'var(--color-neutral-900)', overflow: 'hidden', display: 'flex' }}>
        <div style={{ width: `${pctSaiu}%`, height: '100%', background: 'var(--color-accent-600)' }} />
        <div style={{ width: `${pctAtraso}%`, height: '100%', background: 'var(--color-danger-300)' }} />
        <div style={{ width: `${pctVaiSair}%`, height: '100%', background: 'var(--color-accent-400)' }} />
      </div>
      <div style={{ display: 'flex', gap: '6px 14px', marginTop: 9, fontSize: 11.5, color: 'var(--color-neutral-500)', flexWrap: 'wrap' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, background: 'var(--color-accent-600)' }} />
          Já saiu {short(totals.saiu, privado)}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, background: 'var(--color-accent-400)' }} />
          Ainda sai {short(totals.vaiSair, privado)}
        </span>
        {totals.emAtraso > 0 && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'var(--color-danger-300)' }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: 'var(--color-danger-300)' }} />
            Em atraso de meses anteriores {short(totals.emAtraso, privado)}
          </span>
        )}
      </div>
      {(totals.antecipadas > 0 || totals.atrasadas > 0) && (
        <div style={{ fontSize: 11.5, color: 'var(--color-neutral-500)', marginTop: 6, lineHeight: 1.45 }}>
          O que já saiu inclui{' '}
          {[
            totals.antecipadas > 0 && `${short(totals.antecipadas, privado)} de contas de meses seguintes`,
            totals.atrasadas > 0 && `${short(totals.atrasadas, privado)} de meses anteriores`,
          ].filter(Boolean).join(' e ')}
          .
        </div>
      )}

      {isNow && saldo && (
        <div
          style={{
            marginTop: 16, padding: '12px 13px', borderRadius: 'var(--radius-md)',
            background: 'var(--color-surface)', border: '1px solid var(--color-neutral-800)',
          }}
        >
          <button
            onClick={() => setShowBalanceCheck(true)}
            style={{
              display: 'grid', gridTemplateColumns: '34px minmax(0, 1fr) auto', gap: 12, alignItems: 'center',
              width: '100%', padding: 0, border: 0, background: 'transparent',
              color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer',
            }}
          >
            <span className="avatar-icon" style={{ width: 34, height: 34, fontSize: 16, color: 'var(--color-accent-300)' }}>
              <i className="ph ph-wallet" />
            </span>
            {saldo.latest ? (
              <span style={{ minWidth: 0 }}>
                <span className="card-kicker" style={{ display: 'block' }}>Saldo esperado hoje</span>
                <span style={{ display: 'block', fontSize: 17, fontWeight: 500, letterSpacing: '-0.015em', marginTop: 3 }}>
                  {saldo.expected.esperado < 0 ? '−' : ''}{short(Math.abs(saldo.expected.esperado), privado)}
                </span>
                <span style={{ display: 'block', fontSize: 11.5, color: 'var(--color-neutral-400)', marginTop: 3 }}>
                  conferido {short(saldo.expected.base, privado)} em {dayjs(saldo.latest.checkDate).format('DD/MM')}
                  {' · '}+{short(saldo.expected.entrou, privado)} −{short(saldo.expected.saiu, privado)}
                </span>
                {saldo.diagnosis && saldo.diagnosis.status !== 'ok' && (
                  <span style={{ display: 'block', fontSize: 11.5, color: 'var(--color-accent-300)', marginTop: 3 }}>
                    {short(Math.abs(saldo.diagnosis.diferenca), privado)}{' '}
                    {saldo.diagnosis.status === 'faltaSaida' ? 'em saídas sem registro' : 'em entradas sem registro'}
                  </span>
                )}
              </span>
            ) : (
              <span style={{ minWidth: 0 }}>
                <span className="card-kicker" style={{ display: 'block' }}>Saldo esperado hoje</span>
                <span style={{ display: 'block', fontSize: 17, fontWeight: 500, letterSpacing: '-0.015em', marginTop: 3 }}>
                  {saldo.expected.esperado < 0 ? '−' : ''}{short(Math.abs(saldo.expected.esperado), privado)}
                </span>
                <span style={{ display: 'block', fontSize: 11.5, color: 'var(--color-neutral-400)', marginTop: 3 }}>
                  Desde o dia 1 · toque e informe quanto você tem hoje somando as contas
                </span>
              </span>
            )}
            <i className="ph ph-caret-right" style={{ fontSize: 14, color: 'var(--color-neutral-500)' }} />
          </button>
          {saldo.expected.antecipadas > 0 && (
            <button
              onClick={() => setShowAntecipadas(true)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: 9, marginLeft: 46, padding: '3px 8px', borderRadius: 999,
                border: 0, background: 'var(--color-accent-900)', color: 'var(--color-accent-300)', fontSize: 11,
                font: 'inherit', cursor: 'pointer',
              }}
            >
              <i className="ph ph-fast-forward" style={{ fontSize: 11 }} />
              inclui {short(saldo.expected.antecipadas, privado)} antecipados {antecipadasDe(saldo.expected.itensAntecipados)}
            </button>
          )}
        </div>
      )}

      {/* Quatro números lado a lado; a contagem de cada um fica no título (tooltip). */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6, marginTop: 18 }}>
        {[
          { label: 'Fixo', value: short(totals.fixos, privado), note: `${totals.nFix} regras sem fim` },
          { label: 'Variável', value: short(totals.variaveis, privado), note: `${totals.nVar} contas que oscilam` },
          { label: 'Parcelas', value: short(totals.parcelas, privado), note: `${totals.nParc} com fim marcado` },
          // Abre as receitas do mês (lista, edição e exclusão).
          { label: 'Renda', value: short(totals.renda, privado), note: 'entradas do mês', onClick: () => setShowIncomes(true) },
        ].map((b) => (
          <div
            key={b.label}
            className="card"
            {...(b.onClick && {
              role: 'button',
              tabIndex: 0,
              onClick: b.onClick,
              onKeyDown: (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && b.onClick(),
            })}
            title={b.note}
            style={{ padding: '9px 8px 10px', gap: 0, minWidth: 0, cursor: b.onClick ? 'pointer' : undefined }}
          >
            <div className="card-kicker" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              {b.label}
              {b.onClick && <i className="ph ph-caret-right" style={{ fontSize: 11 }} />}
            </div>
            <div
              style={{
                fontSize: 14, fontWeight: 500, marginTop: 4, letterSpacing: '-0.015em',
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
              }}
            >
              {b.value}
            </div>
          </div>
        ))}
      </div>

      {/* Só aparece em situação de risco (o mês tranquilo não tem aviso). */}
      {alerta && (
        <div
          role="alert"
          style={{
            display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: 16, padding: '12px 13px',
            borderRadius: 'var(--radius-md)', background: 'var(--color-danger-900)', border: '1px solid var(--color-danger-700)',
          }}
        >
          <i className={alerta.icon} style={{ color: 'var(--color-danger-300)', fontSize: 16, lineHeight: 1.35 }} />
          <div style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--color-neutral-100)' }}>{alerta.text}</div>
        </div>
      )}

      {isLoading ? (
        <div style={{ marginTop: 24, fontSize: 13, color: 'var(--color-neutral-500)', textAlign: 'center', padding: '24px 0' }}>
          Carregando…
        </div>
      ) : isError ? (
        <div style={{ marginTop: 24, textAlign: 'center' }}>
          <div style={{ fontSize: 13, color: 'var(--color-accent-300)' }}>
            {error instanceof Error ? error.message : 'Erro ao carregar os lançamentos do mês.'}
          </div>
          <button className="btn btn-secondary" onClick={refetch} style={{ marginTop: 12 }}>Tentar de novo</button>
        </div>
      ) : groups.length === 0 ? (
        <div style={{ marginTop: 24, fontSize: 13, color: 'var(--color-neutral-500)', textAlign: 'center', padding: '24px 0' }}>
          Nenhum lançamento neste mês.
        </div>
      ) : (
        groups.map((g) => {
          const open = groupOpen[g.label] ?? !g.paid;
          const showAll = groupShowAll[g.label] ?? false;
          const visible = showAll ? g.items : g.items.slice(0, GROUP_PREVIEW);
          const hidden = g.items.length - visible.length;
          return (
            <div key={g.label} style={{ marginTop: 22 }}>
              <button
                onClick={() => setGroupOpen((s) => ({ ...s, [g.label]: !open }))}
                aria-expanded={open}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', width: '100%',
                  padding: '0 0 6px', border: 0, background: 'transparent', cursor: 'pointer', color: 'inherit',
                  fontFamily: 'inherit', textAlign: 'left',
                }}
              >
                <span
                  className="section-kicker"
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    ...(g.late && { color: 'var(--color-danger-300)', fontWeight: 600 }),
                  }}
                >
                  <i className={open ? 'ph ph-caret-down' : 'ph ph-caret-right'} style={{ fontSize: 11 }} />
                  {g.label}
                  <span style={{ color: g.late ? 'var(--color-danger-300)' : 'var(--color-neutral-500)' }}>· {g.items.length}</span>
                </span>
                <span style={{ fontSize: 12, color: 'var(--color-neutral-500)' }}>{short(g.sum, privado)}</span>
              </button>
              {open && visible.map((o) => (
                <OccRow
                  key={o.key}
                  occurrence={o}
                  daysLate={g.late ? daysLateOf(o) : null}
                  open={swiped?.key === o.key ? swiped.side : null}
                  onOpenChange={(side) => setSwiped(side ? { key: o.key, side } : null)}
                  onPay={() => openPay(o, year, month0)}
                  onTap={() => openDetail(o, year, month0)}
                  onEdit={() => setEditing(debtOf(o) ?? null)}
                  onDelete={() => setDeleting(debtOf(o) ?? null)}
                />
              ))}
              {open && g.items.length > GROUP_PREVIEW && (
                <button
                  className="btn btn-ghost"
                  onClick={() => setGroupShowAll((s) => ({ ...s, [g.label]: !showAll }))}
                  style={{ width: '100%', marginTop: 4, fontSize: 12.5 }}
                >
                  {showAll ? 'Mostrar menos' : `Ver mais ${hidden}`}
                </button>
              )}
            </div>
          );
        })
      )}

      {editing && (
        <DebtEditSheet
          debt={editing}
          parent={parentOf(editing, debtsById)}
          lists={lists ?? []}
          onClose={() => setEditing(null)}
        />
      )}

      {deleting && (
        <DebtDeleteSheet
          debt={deleting}
          parent={parentOf(deleting, debtsById)}
          privado={privado}
          onClose={() => setDeleting(null)}
        />
      )}

      {showIncomes && <IncomesSheet year={year} month0={month0} privado={privado} onClose={() => setShowIncomes(false)} />}
      {showBalanceCheck && saldo && <BalanceCheckSheet state={saldo} onClose={() => setShowBalanceCheck(false)} />}
      {showAntecipadas && saldo && (
        <AntecipadasSheet
          items={saldo.expected.itensAntecipados}
          total={saldo.expected.antecipadas}
          onClose={() => setShowAntecipadas(false)}
        />
      )}
    </div>
  );
}
