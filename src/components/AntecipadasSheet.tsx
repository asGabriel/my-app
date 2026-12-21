import dayjs from 'dayjs';
import { parentOf } from '../finance/debt';
import type { AdvancePaymentItem } from '../finance/balanceEngine';
import { MESES_CURTOS, useFinanceMonth } from '../finance/FinanceMonthContext';
import { money } from '../finance/format';
import { occurrenceFromDebt } from '../finance/monthEngine';

interface AntecipadasSheetProps {
  items: AdvancePaymentItem[];
  total: number;
  onClose: () => void;
}

/** Pagamentos feitos desde a base do saldo para contas que vencem em mês futuro. */
export function AntecipadasSheet({ items, total, onClose }: AntecipadasSheetProps) {
  const { privado, debtsById, openDetail } = useFinanceMonth();

  const openItem = (item: AdvancePaymentItem) => {
    const due = dayjs(item.debt.dueDate);
    openDetail(occurrenceFromDebt(item.debt, parentOf(item.debt, debtsById)), due.year(), due.month());
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <div className="field-kicker">Antecipadas · {money(total, privado)}</div>
        <div style={{ fontSize: 12, lineHeight: 1.45, color: 'var(--color-neutral-400)', marginTop: 4 }}>
          Já saíram do saldo, mas vencem em meses seguintes — lá elas aparecem como pagas.
        </div>

        <div style={{ marginTop: 12 }}>
          {items.map((item) => {
            const due = dayjs(item.debt.dueDate);
            const o = occurrenceFromDebt(item.debt, parentOf(item.debt, debtsById));
            const mesRef = `${MESES_CURTOS[due.month()]}/${String(due.year()).slice(2)}`;
            return (
              <button
                key={item.payment.id}
                onClick={() => openItem(item)}
                style={{
                  display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: '4px 12px', width: '100%',
                  padding: '10px 0', border: 0, borderBottom: '1px solid var(--color-divider)', background: 'transparent',
                  color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {o.name}
                </span>
                <span style={{ fontSize: 14, fontWeight: 500, textAlign: 'right' }}>{money(item.amount, privado)}</span>
                <span style={{ fontSize: 11.5, color: 'var(--color-neutral-500)' }}>
                  vence {due.format('DD')}/{MESES_CURTOS[due.month()]} · pago {dayjs(item.payment.paymentDate).format('DD/MM')}
                </span>
                <span style={{ fontSize: 11, textAlign: 'right', color: 'var(--color-accent-300)' }}>
                  {o.installmentId ? `${o.installmentId}/${o.installmentCount} · ` : ''}{mesRef}
                </span>
              </button>
            );
          })}
        </div>

        <button className="btn btn-ghost btn-block" onClick={onClose} style={{ marginTop: 12, justifyContent: 'center' }}>
          Fechar
        </button>
      </div>
    </div>
  );
}
