import dayjs from 'dayjs';
import { parentOf } from '../finance/debt';
import { MESES_CURTOS, MESES_LONGOS, useFinanceMonth } from '../finance/FinanceMonthContext';
import { money } from '../finance/format';
import { occurrenceFromDebt, type CashMovement, type CashMovementItem } from '../finance/monthEngine';

interface MovimentoSheetProps {
  movimento: CashMovement;
  onClose: () => void;
}

/** Detalhe do "Movimento do mês" (aba Mês): o que entrou e saiu do dia 1 até
 * hoje, com as saídas separadas pelo vencimento do débito pago. */
export function MovimentoSheet({ movimento: m, onClose }: MovimentoSheetProps) {
  const { privado, debtsById, openDetail } = useFinanceMonth();
  const today = dayjs();
  const mesAnterior = today.subtract(1, 'month').endOf('month');

  const openItem = (item: CashMovementItem) => {
    const due = dayjs(item.debt.dueDate);
    openDetail(occurrenceFromDebt(item.debt, parentOf(item.debt, debtsById)), due.year(), due.month());
  };

  const row = (label: string, value: string, opts: { accent?: boolean; strong?: boolean } = {}) => (
    <div className="kv-row" style={{ borderBottom: 0, paddingBottom: 0, fontWeight: opts.strong ? 500 : undefined }}>
      <span className="kv-row-label" style={opts.accent ? { color: 'var(--color-accent-300)' } : undefined}>{label}</span>
      <span className="kv-row-value" style={opts.accent ? { color: 'var(--color-accent-300)' } : undefined}>{value}</span>
    </div>
  );

  const itemList = (title: string, items: CashMovementItem[], verbo: 'vence' | 'venceu') =>
    items.length > 0 && (
      <div style={{ marginTop: 18 }}>
        <div className="card-kicker">{title}</div>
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
                {verbo} {due.format('DD')}/{MESES_CURTOS[due.month()]} · pago {dayjs(item.payment.paymentDate).format('DD/MM')}
              </span>
              <span style={{ fontSize: 11, textAlign: 'right', color: verbo === 'vence' ? 'var(--color-accent-300)' : 'var(--color-neutral-500)' }}>
                {o.installmentId ? `${o.installmentId}/${o.installmentCount} · ` : ''}{mesRef}
              </span>
            </button>
          );
        })}
      </div>
    );

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <div className="field-kicker">Movimento de {MESES_LONGOS[today.month()]}</div>
        <div style={{ fontSize: 12, lineHeight: 1.45, color: 'var(--color-neutral-400)', marginTop: 4 }}>
          Do dia 1 até hoje ({today.format('DD/MM')}), pela data em que o dinheiro entrou ou saiu.
        </div>

        <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 9 }}>
          {row('Entrou', `+${money(m.entrou, privado)}`)}
          {row('Saiu', `−${money(m.saiu, privado)}`)}
          <div
            style={{
              display: 'flex', flexDirection: 'column', gap: 7, padding: '10px 12px',
              borderRadius: 'var(--radius-md)', background: 'var(--color-neutral-900)',
            }}
          >
            {row(`Contas de ${MESES_LONGOS[today.month()]}`, money(m.doMes, privado))}
            {m.antecipadas > 0 && row('Antecipadas · vencem depois', money(m.antecipadas, privado), { accent: true })}
            {m.atrasadas > 0 && row('Atrasadas · venceram antes', money(m.atrasadas, privado))}
            {m.semVencimento > 0 && row('Sem vencimento identificado', money(m.semVencimento, privado))}
          </div>
          <div
            className="kv-row"
            style={{ borderBottom: 0, paddingTop: 10, borderTop: '1px solid var(--color-divider)', fontSize: 15, fontWeight: 500 }}
          >
            <span>Movimento</span>
            <span>{m.saldo >= 0 ? '+' : '−'}{money(Math.abs(m.saldo), privado)}</span>
          </div>
        </div>

        {itemList('Antecipadas', m.itensAntecipados, 'vence')}
        {itemList('Atrasadas', m.itensAtrasados, 'venceu')}

        <div
          style={{
            display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: 16, padding: '11px 12px',
            borderRadius: 'var(--radius-md)', background: 'var(--color-accent-900)', border: '1px solid var(--color-accent-700)',
          }}
        >
          <i className="ph ph-info" style={{ color: 'var(--color-accent-300)', fontSize: 15, lineHeight: 1.4 }} />
          <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--color-accent-200)' }}>
            Não é o saldo da conta: o banco também soma o que já havia em {mesAnterior.format('DD/MM')}. Compare com o
            extrato de {MESES_LONGOS[today.month()]}.
            {m.antecipadas > 0 && ' As antecipadas já aparecem como pagas no mês em que vencem.'}
          </div>
        </div>

        <button className="btn btn-ghost btn-block" onClick={onClose} style={{ marginTop: 12, justifyContent: 'center' }}>
          Fechar
        </button>
      </div>
    </div>
  );
}
