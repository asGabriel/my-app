import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import dayjs from 'dayjs';
import {
  schemas,
  useCreateFinanceDebt,
  useFinanceLists,
  type CreateDebtRequest,
  type ExpenseType,
} from '../../api';
import { useFinanceMonth } from '../../finance/FinanceMonthContext';
import { money, short } from '../../finance/format';
import { categoryIcon } from '../../finance/categoryIcon';
import { DEBT_CATEGORY_OPTIONS, type DebtCategory } from '../../utils/constants';
import { DebtListPicker } from '../../components/DebtListPicker';
import { NovaReceitaForm } from './NovaReceitaForm';

/** O que a aba Novo registra: um débito (formulário de uma tela) ou uma receita. */
type Kind = 'debito' | 'receita';

const KIND_OPTIONS: { value: Kind; label: string }[] = [
  { value: 'debito', label: 'Débito' },
  { value: 'receita', label: 'Receita' },
];

type Tipo = 'parcelado' | 'fixo' | 'avulso';

// `fixo` fica escondido até o módulo `finance` ter recorrência.
const TIPO_OPTIONS: { v: Tipo; label: string; desc: string; hidden?: boolean }[] = [
  { v: 'avulso', label: 'Avulso', desc: 'Acontece uma vez só.' },
  { v: 'parcelado', label: 'Parcelado', desc: 'Tem fim. Ex.: 12x.' },
  { v: 'fixo', label: 'Recorrente fixo', desc: 'Mesmo valor todo mês, sem fim.', hidden: true },
];

/** Vencimento sugerido: hoje, se o mês selecionado é o corrente; senão o dia
 * 10 dele. Qualquer dia vale — nas parcelas seguintes o backend ajusta para o
 * último dia quando o mês é mais curto (31/01 → 28/02). */
function defaultDueDate(year: number, month0: number): string {
  const today = dayjs();
  const first = dayjs(new Date(year, month0, 1));
  return (first.isSame(today, 'month') ? today : first.date(10)).format('YYYY-MM-DD');
}

function pillClass(active: boolean) {
  return active ? 'pill pill-active' : 'pill';
}

export function NovoTab() {
  const navigate = useNavigate();
  const { selected, getTotals, hasMonth } = useFinanceMonth();

  const createDebt = useCreateFinanceDebt();
  const { data: lists = [] } = useFinanceLists();

  const location = useLocation();
  // Quem navega para cá pode pedir o modo receita (ex.: sheet de receitas do mês).
  const [kind, setKind] = useState<Kind>(() =>
    (location.state as { kind?: Kind } | null)?.kind === 'receita' ? 'receita' : 'debito'
  );
  const [done, setDone] = useState<{ name: string; value: string; texto: string; impacto: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    nome: '',
    valor: '',
    categoria: 'HOME' as DebtCategory,
    tipo: 'parcelado' as Tipo,
    n: '12',
    dueDate: defaultDueDate(selected.year, selected.month0),
    expenseType: schemas.ExpenseType.enum.VARIABLE as ExpenseType,
    listId: null as string | null,
  });

  // Arredonda para centavos: o backend rejeita valores com mais de 2 casas.
  const valorNum = Math.round((parseFloat(form.valor.replace(',', '.')) || 0) * 100) / 100;
  const nParc = Math.max(1, Math.min(48, parseInt(form.n, 10) || 12));
  const due = dayjs(form.dueDate);
  const validDue = form.dueDate !== '' && due.isValid();
  const year = due.year();
  const month0 = due.month();
  const startLabel = due.format('MMM/YY');
  const endLabel = due.add(nParc - 1, 'month').format('MMM/YY');
  const totals = getTotals(year, month0);
  const parcelado = form.tipo === 'parcelado';

  const isPending = createDebt.isPending;
  const canCreate = valorNum > 0 && validDue && !isPending;

  const previewTexto =
    parcelado
      ? nParc === 1
        ? `1 lançamento de ${money(valorNum, false)} em ${startLabel}, parcelado em 1x.`
        : `${nParc} lançamentos de ${money(valorNum, false)}, de ${startLabel} a ${endLabel}. Total ${money(valorNum * nParc, false)}.`
      : form.tipo === 'avulso'
        ? `1 lançamento de ${money(valorNum, false)} em ${due.format('DD/MM/YY')}, sem repetição.`
        : `Um lançamento por mês a partir de ${startLabel}, sem data de fim (${money(valorNum, false)}/mês).`;

  // Fora da janela buscada pelo contexto não há totais para comparar.
  const impacto = !validDue || !hasMonth(year, month0)
    ? null
    : parcelado
      ? `As parcelas somam ${short(totals.parcelas + valorNum, false)} no mês. O livre de ${startLabel} cai para ${short(totals.livre - valorNum, false)}.`
      : form.tipo === 'avulso'
        ? `O livre de ${startLabel} cai para ${short(totals.livre - valorNum, false)}.`
        : `Seu custo fixo mensal vai para ${short(totals.fixos + valorNum, false)}, sem data de fim.`;

  const resetForm = () => {
    setForm((f) => ({ ...f, nome: '', valor: '' }));
    setDone(null);
    setError(null);
  };

  const handleCriar = () => {
    if (!canCreate) return;
    setError(null);

    const run = async () => {
      if (form.tipo === 'fixo') {
        throw new Error('Recorrência ainda não está disponível');
      }

      const payload: CreateDebtRequest =
        parcelado
          ? {
              description: form.nome.trim() || 'Nova despesa',
              dueDate: due.format('YYYY-MM-DD'),
              totalAmount: (valorNum * nParc).toFixed(2),
              category: form.categoria,
              listId: form.listId ?? undefined,
              installmentCount: nParc,
            }
          : {
              description: form.nome.trim() || 'Nova despesa',
              dueDate: due.format('YYYY-MM-DD'),
              totalAmount: valorNum.toFixed(2),
              category: form.categoria,
              expenseType: form.expenseType,
              listId: form.listId ?? undefined,
            };
      await createDebt.mutateAsync(payload);
      setDone({ name: form.nome.trim() || 'Nova despesa', value: money(valorNum, false), texto: previewTexto, impacto });
    };

    run().catch((e) => setError(e instanceof Error ? e.message : 'Erro ao criar lançamento'));
  };

  const kindToggle = (
    <div className="segmented" role="group" aria-label="Tipo de lançamento" style={{ marginTop: 8 }}>
      {KIND_OPTIONS.map((o) => (
        <button key={o.value} onClick={() => setKind(o.value)} aria-pressed={kind === o.value}>
          {o.label}
        </button>
      ))}
    </div>
  );

  if (kind === 'receita') return <NovaReceitaForm header={kindToggle} />;

  if (done) {
    return (
      <div>
        <div style={{ marginTop: 8, display: 'flex', gap: 12, alignItems: 'center' }}>
          <div
            className="avatar-icon"
            style={{ width: 44, height: 44, fontSize: 22, background: 'var(--color-accent-900)', border: '1px solid var(--color-accent-600)' }}
          >
            <i className="ph ph-check" />
          </div>
          <div>
            <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 500, fontSize: 17 }}>{done.name}</div>
            <div style={{ fontSize: 12.5, color: 'var(--color-neutral-500)', marginTop: 2 }}>{done.value}</div>
          </div>
        </div>
        <div style={{ fontSize: 13, color: 'var(--color-neutral-400)', marginTop: 16, lineHeight: 1.55 }}>{done.texto}</div>
        {done.impacto && (
          <div style={{ fontSize: 13, color: 'var(--color-accent-200)', marginTop: 10, lineHeight: 1.55 }}>{done.impacto}</div>
        )}
        <button className="btn btn-primary btn-block" onClick={() => navigate('/')} style={{ marginTop: 20, justifyContent: 'center' }}>
          Ver no mês
        </button>
        <button className="btn btn-ghost btn-block" onClick={resetForm} style={{ marginTop: 8, justifyContent: 'center' }}>
          Cadastrar outra despesa
        </button>
      </div>
    );
  }

  return (
    <div>
      {kindToggle}

      <div style={{ marginTop: 22 }}>
        <label htmlFor="novo-valor" className="field-kicker">{parcelado ? 'Valor da parcela' : 'Valor'}</label>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 8, borderBottom: '1px solid var(--color-accent-700)', paddingBottom: 8 }}>
          <span style={{ fontSize: 19, color: 'var(--color-neutral-500)' }}>R$</span>
          <input
            id="novo-valor"
            type="text"
            inputMode="decimal"
            placeholder="0,00"
            value={form.valor}
            onChange={(e) => setForm((f) => ({ ...f, valor: e.target.value }))}
            style={{
              flex: '1 1 auto', minWidth: 0, background: 'transparent', border: 0, outline: 'none',
              color: 'var(--color-text)', fontFamily: 'var(--font-heading)', fontWeight: 500, fontSize: 34, letterSpacing: '-0.03em',
            }}
          />
        </div>
      </div>

      <div className="field" style={{ marginTop: 20 }}>
        <label htmlFor="novo-nome">Descrição</label>
        <input
          className="input"
          id="novo-nome"
          type="text"
          placeholder="Ex.: Geladeira nova"
          value={form.nome}
          onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
        />
      </div>

      <div style={{ marginTop: 18 }}>
        <div className="field-kicker" style={{ paddingBottom: 8 }}>Como se repete</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
          {TIPO_OPTIONS.filter((o) => !o.hidden).map((o) => {
            const active = form.tipo === o.v;
            return (
              <button
                key={o.v}
                onClick={() => setForm((f) => ({ ...f, tipo: o.v }))}
                aria-pressed={active}
                className="card"
                style={{
                  textAlign: 'left', cursor: 'pointer', padding: '10px 12px', gap: 0, border: 0, color: 'inherit',
                  fontFamily: 'inherit',
                  boxShadow: active ? 'inset 0 0 0 1px var(--color-accent-600)' : 'var(--shadow-sm)',
                  background: active ? 'var(--color-accent-900)' : undefined,
                }}
              >
                <div style={{ fontSize: 13.5, fontWeight: 500, color: active ? 'var(--color-accent-200)' : 'var(--color-text)' }}>{o.label}</div>
                <div style={{ fontSize: 11.5, color: 'var(--color-neutral-500)', marginTop: 3 }}>{o.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginTop: 18 }}>
        <div className="field">
          <label htmlFor="novo-vencimento">{parcelado ? '1º vencimento' : 'Vencimento'}</label>
          <input
            className="input"
            id="novo-vencimento"
            type="date"
            value={form.dueDate}
            onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
            style={{ colorScheme: 'dark' }}
          />
        </div>
        {parcelado && (
          <div className="field">
            {/* Mesmo visual do `.field > label`, mas não é label: não há um input só para associar. */}
            <span
              id="novo-parcelas"
              style={{ display: 'block', fontSize: 12, marginBottom: 5, color: 'color-mix(in srgb, var(--color-text) 70%, transparent)' }}
            >
              Parcelas
            </span>
            <div
              role="group"
              aria-labelledby="novo-parcelas"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}
            >
              <button
                className="btn btn-secondary btn-icon"
                onClick={() => setForm((f) => ({ ...f, n: String(Math.max(1, nParc - 1)) }))}
                aria-label="Menos uma parcela"
                style={{ width: 36, height: 36 }}
              >
                <i className="ph ph-minus" />
              </button>
              <div style={{ fontFamily: 'var(--font-heading)', fontSize: 16, fontWeight: 500, textAlign: 'center' }}>{nParc}x</div>
              <button
                className="btn btn-secondary btn-icon"
                onClick={() => setForm((f) => ({ ...f, n: String(Math.min(48, nParc + 1)) }))}
                aria-label="Mais uma parcela"
                style={{ width: 36, height: 36 }}
              >
                <i className="ph ph-plus" />
              </button>
            </div>
          </div>
        )}
      </div>

      {form.tipo === 'avulso' && (
        <div style={{ marginTop: 16 }}>
          <div className="field-kicker" style={{ paddingBottom: 8 }}>Tipo de despesa</div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className={pillClass(form.expenseType === schemas.ExpenseType.enum.FIXED)}
              onClick={() => setForm((f) => ({ ...f, expenseType: schemas.ExpenseType.enum.FIXED }))}
            >
              Fixa pontual
            </button>
            <button
              className={pillClass(form.expenseType === schemas.ExpenseType.enum.VARIABLE)}
              onClick={() => setForm((f) => ({ ...f, expenseType: schemas.ExpenseType.enum.VARIABLE }))}
            >
              Variável
            </button>
          </div>
        </div>
      )}

      <div style={{ marginTop: 18 }}>
        <div className="field-kicker" style={{ paddingBottom: 8 }}>Categoria</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
          {DEBT_CATEGORY_OPTIONS.map((c) => {
            const active = form.categoria === c.value;
            return (
              <button
                key={c.value}
                onClick={() => setForm((f) => ({ ...f, categoria: c.value }))}
                aria-pressed={active}
                style={{
                  minHeight: 60, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4,
                  padding: '6px 4px', borderRadius: 'var(--radius-md)', cursor: 'pointer', fontFamily: 'inherit',
                  border: `1px solid ${active ? 'var(--color-accent-600)' : 'var(--color-divider)'}`,
                  background: active ? 'var(--color-accent-900)' : 'transparent',
                  color: active ? 'var(--color-accent-200)' : 'var(--color-neutral-400)',
                }}
              >
                <i className={categoryIcon(c.value)} style={{ fontSize: 18 }} />
                <span style={{ fontSize: 11, lineHeight: 1.2, textAlign: 'center' }}>{c.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        <DebtListPicker
          lists={lists}
          value={form.listId}
          onChange={(listId) => setForm((f) => ({ ...f, listId }))}
          onError={setError}
          disabled={isPending}
        />
      </div>

      {/* Rodapé fixo: o que vai ser criado e o impacto no livre, sempre à vista do botão. */}
      <div className="sticky-footer" style={{ marginTop: 22 }}>
        {valorNum > 0 && (
          <div style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--color-neutral-400)' }}>
            {previewTexto}
            {impacto && <span style={{ color: 'var(--color-accent-200)' }}> {impacto}</span>}
          </div>
        )}
        {error && (
          <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--color-danger-300)' }}>{error}</div>
        )}
        <button
          className="btn btn-primary btn-block"
          onClick={handleCriar}
          disabled={!canCreate}
          style={{ marginTop: 10, justifyContent: 'center' }}
        >
          {isPending ? 'Criando…' : parcelado ? `Criar ${nParc} ${nParc === 1 ? 'parcela' : 'parcelas'}` : 'Criar débito'}
        </button>
      </div>
    </div>
  );
}
