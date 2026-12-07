import { useFinanceMonth, MESES_LONGOS } from '../../finance/FinanceMonthContext';

const ARROW_STYLE = { width: 40, height: 40, fontSize: 16 } as const;

/** Seletor de mês compacto (‹ Dezembro 2026 ›), o mesmo em todas as abas do
 * Controle Mensal. As setas param nas pontas da janela de meses do contexto;
 * fora do mês atual, tocar no nome volta para ele. */
export function MonthStepper() {
  const { months, mi, setMi } = useFinanceMonth();
  const current = months[mi];
  const todayIdx = months.findIndex((m) => m.isCurrent);
  const isToday = mi === todayIdx;
  const label = `${MESES_LONGOS[current.month0].replace(/^./, (c) => c.toUpperCase())} ${current.year}`;

  return (
    <div
      role="group"
      aria-label="Selecionar mês"
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: 'var(--color-surface)', borderRadius: 'var(--radius-md)', padding: 2,
      }}
    >
      <button
        className="btn btn-ghost btn-icon"
        onClick={() => setMi(mi - 1)}
        disabled={mi === 0}
        aria-label="Mês anterior"
        style={ARROW_STYLE}
      >
        <i className="ph ph-caret-left" />
      </button>
      <button
        onClick={() => setMi(todayIdx)}
        disabled={isToday}
        aria-label={isToday ? label : `${label} — voltar para o mês atual`}
        style={{
          display: 'flex', alignItems: 'center', gap: 8, border: 0, background: 'transparent',
          color: 'var(--color-text)', fontFamily: 'var(--font-body)', fontSize: 14, fontWeight: 500,
          padding: '8px 12px', cursor: isToday ? 'default' : 'pointer',
        }}
      >
        {label}
        {!isToday && (
          <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--color-accent-300)' }}>hoje</span>
        )}
      </button>
      <button
        className="btn btn-ghost btn-icon"
        onClick={() => setMi(mi + 1)}
        disabled={mi === months.length - 1}
        aria-label="Próximo mês"
        style={ARROW_STYLE}
      >
        <i className="ph ph-caret-right" />
      </button>
    </div>
  );
}
