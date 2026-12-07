import { useState } from 'react';
import type { DebtCategory, DebtList, ExpenseType } from '../api';
import { categoryIcon } from '../finance/categoryIcon';
import { EMPTY_SHEET_FILTERS, countSheetFilters, type DebtSheetFilters } from '../finance/debtFilters';
import { DEBT_CATEGORY_LABELS, EXPENSE_TYPE_OPTIONS } from '../utils/constants';

interface Option<T> {
  value: T;
  label: string;
  icon?: string;
  /** Débitos do mês com essa opção (sem considerar os outros filtros). */
  count: number;
}

interface DebtFiltersSheetProps {
  /** Só as listas/categorias com débito no mês, como já fazia a aba. */
  lists: DebtList[];
  categories: DebtCategory[];
  /** Quantos débitos do mês têm cada valor — mostrado ao lado da opção. */
  countBy: {
    list: (id: string) => number;
    expenseType: (t: ExpenseType) => number;
    category: (c: DebtCategory) => number;
  };
  value: DebtSheetFilters;
  /** Quantos débitos a tela mostraria com esses filtros (status e busca incluídos). */
  resultCount: (draft: DebtSheetFilters) => number;
  onApply: (next: DebtSheetFilters) => void;
  onClose: () => void;
}

/** Os filtros são editados num rascunho: só valem ao tocar em "Ver N débitos";
 * fechar ou cancelar descarta. Cada grupo é de escolha única — tocar na opção
 * ativa desmarca, como os chips antigos. */
export function DebtFiltersSheet({ lists, categories, countBy, value, resultCount, onApply, onClose }: DebtFiltersSheetProps) {
  const [draft, setDraft] = useState<DebtSheetFilters>(value);
  const results = resultCount(draft);

  const sections: { key: keyof DebtSheetFilters; title: string; options: Option<string>[] }[] = [
    {
      key: 'listId',
      title: 'Lista',
      options: lists.map((l) => ({ value: l.id, label: l.name, count: countBy.list(l.id) })),
    },
    {
      key: 'expenseType',
      title: 'Tipo',
      options: EXPENSE_TYPE_OPTIONS.map((o) => ({ value: o.value, label: o.label, count: countBy.expenseType(o.value) })),
    },
    {
      key: 'category',
      title: 'Categoria',
      options: categories.map((c) => ({
        value: c, label: DEBT_CATEGORY_LABELS[c], icon: categoryIcon(c), count: countBy.category(c),
      })),
    },
  ];

  const toggle = (key: keyof DebtSheetFilters, v: string) =>
    setDraft((d) => ({ ...d, [key]: d[key] === v ? null : v }));

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="Filtros" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 500, fontSize: 17 }}>Filtros</div>
          <button
            className="btn btn-ghost"
            onClick={() => setDraft(EMPTY_SHEET_FILTERS)}
            disabled={countSheetFilters(draft) === 0}
            style={{ fontSize: 13, color: 'var(--color-accent-300)' }}
          >
            Limpar tudo
          </button>
        </div>

        {sections.map((sec) => sec.options.length > 0 && (
          <div key={sec.key} style={{ marginTop: 18 }}>
            <div className="field-kicker" style={{ paddingBottom: 8 }}>{sec.title}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {sec.options.map((o) => {
                const active = draft[sec.key] === o.value;
                return (
                  <button
                    key={o.value}
                    onClick={() => toggle(sec.key, o.value)}
                    className={active ? 'pill pill-active' : 'pill'}
                    aria-pressed={active}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 36, fontSize: 13 }}
                  >
                    {active ? <i className="ph ph-check" style={{ fontSize: 13 }} /> : o.icon && <i className={o.icon} style={{ fontSize: 13 }} />}
                    {o.label}
                    <span style={{ fontSize: 11.5, opacity: 0.75 }}>{o.count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        <div style={{ display: 'flex', gap: 8, marginTop: 22 }}>
          <button className="btn btn-secondary" onClick={onClose} style={{ justifyContent: 'center' }}>
            Cancelar
          </button>
          <button
            className="btn btn-primary"
            onClick={() => onApply(draft)}
            style={{ flex: '1 1 auto', justifyContent: 'center' }}
          >
            {results === 1 ? 'Ver 1 débito' : `Ver ${results} débitos`}
          </button>
        </div>
      </div>
    </div>
  );
}
