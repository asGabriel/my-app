import dayjs from 'dayjs';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCreateFinanceBalanceCheck, useDeleteFinanceBalanceCheck } from '../api';
import type { ExpectedBalanceState } from '../finance/useExpectedBalance';
import { useFinanceMonth } from '../finance/FinanceMonthContext';
import { money } from '../finance/format';
import type { Occurrence } from '../finance/monthEngine';

interface BalanceCheckSheetProps {
  state: ExpectedBalanceState;
  onClose: () => void;
}

/** Diferença de valor abaixo disso conta como "mesmo valor" ao destacar uma conta candidata. */
const MATCH_EPSILON = 0.01;

function parseAmount(raw: string): number | null {
  // Com vírgula, ela é o decimal e os pontos são milhar ("1.234,56"); sem vírgula, o ponto é o decimal.
  const trimmed = raw.trim();
  const normalized = trimmed.includes(',') ? trimmed.replace(/\./g, '').replace(',', '.') : trimmed;
  if (!/^-?\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return parseFloat(normalized);
}

/**
 * "Quanto você tem hoje somando as contas": registra o saldo conferido e
 * mostra o diagnóstico do mais recente contra o que o app esperava.
 */
export function BalanceCheckSheet({ state, onClose }: BalanceCheckSheetProps) {
  const { privado, getOccurrences, openPay } = useFinanceMonth();
  const navigate = useNavigate();
  const createCheck = useCreateFinanceBalanceCheck();
  const deleteCheck = useDeleteFinanceBalanceCheck();
  const [valueRaw, setValueRaw] = useState('');
  const [error, setError] = useState<string | null>(null);

  const today = dayjs();
  const value = parseAmount(valueRaw);
  const { diagnosis } = state;

  const handleSave = async () => {
    if (value === null) return;
    setError(null);
    try {
      // Data local explícita: o "hoje" do servidor é UTC.
      await createCheck.mutateAsync({ amount: value.toFixed(2), checkDate: today.format('YYYY-MM-DD') });
      setValueRaw('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao registrar o saldo');
    }
  };

  const handleDelete = async () => {
    if (!diagnosis) return;
    setError(null);
    try {
      await deleteCheck.mutateAsync({ balanceCheckId: diagnosis.check.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao excluir o saldo');
    }
  };

  // Contas do mês que já venceram e seguem em aberto: talvez já tenham sido pagas sem registro.
  const candidates: Occurrence[] =
    diagnosis?.status === 'faltaSaida'
      ? getOccurrences(today.year(), today.month()).filter((o) => !o.isPaid && o.dueDay <= today.date())
      : [];
  const diffAbs = diagnosis ? Math.abs(diagnosis.diferenca) : 0;
  const isMatch = (o: Occurrence) => Math.abs(o.amount - o.paidAmount - diffAbs) < MATCH_EPSILON;
  const checkDay = diagnosis ? dayjs(diagnosis.check.checkDate).format('DD/MM') : '';

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />

        <div className="field-kicker">Quanto você tem hoje somando as contas</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 8, borderBottom: '1px solid var(--color-accent-700)', paddingBottom: 8 }}>
          <span style={{ fontSize: 19, color: 'var(--color-neutral-500)' }}>R$</span>
          <input
            type="text"
            inputMode="decimal"
            placeholder="0,00"
            value={valueRaw}
            onChange={(e) => setValueRaw(e.target.value)}
            style={{ flex: '1 1 auto', minWidth: 0, background: 'transparent', border: 0, outline: 'none', color: 'var(--color-text)', fontFamily: 'var(--font-heading)', fontWeight: 500, fontSize: 34, letterSpacing: '-0.03em' }}
          />
        </div>
        <div style={{ fontSize: 11.5, color: 'var(--color-neutral-500)', marginTop: 9, lineHeight: 1.45 }}>
          Vale como o saldo no fim de hoje ({today.format('DD/MM')}): o que entrou ou saiu até hoje já está nele.
        </div>
        <button
          className="btn btn-primary btn-block"
          onClick={handleSave}
          disabled={value === null || createCheck.isPending}
          style={{ marginTop: 14, justifyContent: 'center' }}
        >
          {createCheck.isPending ? 'Conferindo…' : 'Conferir saldo'}
        </button>

        {error && <div style={{ marginTop: 12, fontSize: 12.5, color: 'var(--color-accent-300)' }}>{error}</div>}

        {diagnosis && (
          <div style={{ marginTop: 20 }}>
            <div className="card-kicker">Última conferência · {checkDay}</div>
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div className="kv-row" style={{ borderBottom: 0, paddingBottom: 0 }}>
                <span className="kv-row-label">Você informou</span>
                <span className="kv-row-value">{money(parseFloat(diagnosis.check.amount), privado)}</span>
              </div>
              <div className="kv-row" style={{ borderBottom: 0, paddingBottom: 0 }}>
                <span className="kv-row-label">O app esperava</span>
                <span className="kv-row-value">{money(diagnosis.esperado, privado)}</span>
              </div>
            </div>

            <div
              style={{
                display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: 12, padding: '11px 12px',
                borderRadius: 'var(--radius-md)', background: 'var(--color-accent-900)', border: '1px solid var(--color-accent-700)',
              }}
            >
              <i
                className={diagnosis.status === 'ok' ? 'ph ph-check-circle' : 'ph ph-warning-circle'}
                style={{ color: 'var(--color-accent-300)', fontSize: 15, lineHeight: 1.4 }}
              />
              <div style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--color-accent-200)' }}>
                {diagnosis.status === 'ok' && 'Tudo batendo.'}
                {diagnosis.status === 'faltaSaida' &&
                  `Faltam ${money(diffAbs, privado)} em saídas. Registre o que já saiu do banco com a data em que saiu (até ${checkDay}) — se o gasto não existe como despesa, crie e pague.`}
                {diagnosis.status === 'faltaEntrada' &&
                  `Sobram ${money(diffAbs, privado)}: falta registrar uma receita (com data até ${checkDay}), ou algum pagamento registrado não saiu de verdade.`}
              </div>
            </div>

            {candidates.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <div className="card-kicker">Vencidas em aberto · talvez já pagas</div>
                {candidates.map((o) => {
                  const falta = o.amount - o.paidAmount;
                  const match = isMatch(o);
                  return (
                    <div
                      key={o.key}
                      style={{
                        display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto auto', gap: 12, alignItems: 'center',
                        padding: '10px 0', borderBottom: '1px solid var(--color-divider)',
                      }}
                    >
                      <span style={{ minWidth: 0 }}>
                        <span style={{ display: 'block', fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {o.name}
                        </span>
                        <span style={{ display: 'block', fontSize: 11.5, color: match ? 'var(--color-accent-300)' : 'var(--color-neutral-500)' }}>
                          venceu dia {o.dueDay}{match ? ' · mesmo valor da diferença' : ''}
                        </span>
                      </span>
                      <span style={{ fontSize: 14, fontWeight: 500 }}>{money(falta, privado)}</span>
                      <button
                        className={match ? 'btn btn-primary' : 'btn btn-secondary'}
                        onClick={() => openPay(o, today.year(), today.month())}
                        style={{ padding: '6px 12px' }}
                      >
                        Pagar
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {diagnosis.status === 'faltaEntrada' && (
              <button
                className="btn btn-secondary btn-block"
                onClick={() => navigate('/novo', { state: { kind: 'receita' } })}
                style={{ marginTop: 14, justifyContent: 'center' }}
              >
                Registrar receita
              </button>
            )}

            <button
              className="btn btn-ghost btn-block"
              onClick={handleDelete}
              disabled={deleteCheck.isPending}
              style={{ marginTop: 10, justifyContent: 'center', color: 'var(--color-neutral-400)' }}
            >
              {deleteCheck.isPending ? 'Excluindo…' : `Excluir conferência de ${checkDay}`}
            </button>
          </div>
        )}

        <button className="btn btn-ghost btn-block" onClick={onClose} style={{ marginTop: 8, justifyContent: 'center' }}>
          Fechar
        </button>
      </div>
    </div>
  );
}
