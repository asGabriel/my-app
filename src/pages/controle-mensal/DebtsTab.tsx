import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  schemas, useFinanceDebtParents, useFinanceDebts, useFinanceLists,
  type Debt, type DebtCategory, type DebtFilters, type ExpenseType,
} from '../../api';
import { DEBTS_CATEGORY_PARAM, debtAmounts, installmentCountOf, isInstallment, isOpen, isSettled, parentOf } from '../../finance/debt';
import { useFinanceMonth, MESES_LONGOS } from '../../finance/FinanceMonthContext';
import { occurrenceFromDebt } from '../../finance/monthEngine';
import { money, short } from '../../finance/format';
import { categoryIcon } from '../../finance/categoryIcon';
import { DEBT_CATEGORY_LABELS, DEBT_CATEGORY_OPTIONS, EXPENSE_TYPE_LABELS } from '../../utils/constants';
import { DebtEditSheet } from '../../components/DebtEditSheet';
import { DebtDeleteSheet } from '../../components/DebtDeleteSheet';
import { DebtFiltersSheet } from '../../components/DebtFiltersSheet';
import { EMPTY_SHEET_FILTERS, countSheetFilters, type DebtSheetFilters } from '../../finance/debtFilters';
import { SwipeableRow, type SwipeSide } from '../../components/SwipeableRow';
import { debtSwipeActions } from '../../finance/debtSwipeActions';
import { MonthStepper } from './MonthStepper';

type StatusFilter = 'all' | 'open' | 'settled';

const STATUS_OPTIONS: { v: StatusFilter; label: string }[] = [
  { v: 'all', label: 'Todas' },
  { v: 'open', label: 'Em aberto' },
  { v: 'settled', label: 'Quitadas' },
];

type SortKey = 'due' | 'amount' | 'name';

const SORT_OPTIONS: { v: SortKey; label: string }[] = [
  { v: 'due', label: 'Vencimento' },
  { v: 'amount', label: 'Maior valor' },
  { v: 'name', label: 'Nome' },
];

/** Lista plana do mês selecionado: débitos comuns + parcelas (filhas) que
 * vencem nele. Com filtro de data o backend já deixa o pai do parcelamento de
 * fora (ele não tem `due_date`), então o pai é buscado à parte (ver DebtsTab).
 * Status, lista, tipo e categoria são filtrados no cliente sobre o mês inteiro, para as opções
 * de lista/categoria do sheet não sumirem/aparecerem ao trocar os outros filtros. */
function buildFilters(year: number, month0: number): DebtFilters {
  const first = dayjs(new Date(year, month0, 1));
  return {
    includeChildren: true,
    startDate: first.format('YYYY-MM-DD'),
    endDate: first.endOf('month').format('YYYY-MM-DD'),
  };
}

/** Minúsculo e sem acento, para a busca casar "agua" com "Água". */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function matchesStatus(debt: Debt, filter: StatusFilter): boolean {
  if (filter === 'open') return isOpen(debt);
  if (filter === 'settled') return isSettled(debt);
  return true;
}

function matchesSheet(debt: Debt, f: DebtSheetFilters): boolean {
  return (f.listId === null || debt.listId === f.listId)
    && (f.expenseType === null || debt.expenseType === f.expenseType)
    && (f.category === null || debt.category === f.category);
}

/** A API já devolve por vencimento (ORDER BY due_date ASC); as outras ordens
 * são aplicadas aqui, dentro de cada grupo. */
function sortDebts(debts: Debt[], key: SortKey): Debt[] {
  if (key === 'due') return debts;
  const sorted = [...debts];
  if (key === 'amount') sorted.sort((a, b) => debtAmounts(b).total - debtAmounts(a).total);
  else sorted.sort((a, b) => a.description.localeCompare(b.description, 'pt-BR'));
  return sorted;
}

/** Dias desde o vencimento; `null` se ainda não venceu (ou não tem data). */
function daysLateOf(debt: Debt, today: dayjs.Dayjs): number | null {
  if (!debt.dueDate) return null;
  const diff = today.diff(dayjs(debt.dueDate), 'day');
  return diff > 0 ? diff : null;
}

interface DebtGroup {
  key: string;
  label: string;
  debts: Debt[];
  late: boolean;
}

/** Débitos não quitados por proximidade do vencimento: vencidos no topo. */
function groupByDue(debts: Debt[], today: dayjs.Dayjs): DebtGroup[] {
  const weekEnd = today.add(7, 'day');
  const late: Debt[] = [];
  const week: Debt[] = [];
  const later: Debt[] = [];
  debts.forEach((d) => {
    const due = d.dueDate ? dayjs(d.dueDate) : null;
    if (due && due.isBefore(today, 'day')) late.push(d);
    else if (due && !due.isAfter(weekEnd, 'day')) week.push(d);
    else later.push(d);
  });
  return [
    { key: 'late', label: 'Vencidos', debts: late, late: true },
    { key: 'week', label: 'Próximos 7 dias', debts: week, late: false },
    { key: 'later', label: 'Depois', debts: later, late: false },
  ].filter((g) => g.debts.length > 0);
}

function DebtTag({ debt, privado, daysLate }: { debt: Debt; privado: boolean; daysLate: number | null }) {
  const { remaining, paid } = debtAmounts(debt);
  if (isSettled(debt)) return <span style={{ color: 'var(--color-neutral-500)' }}>quitada</span>;
  if (paid > 0.01) return <span style={{ color: 'var(--color-accent-300)' }}>falta {short(remaining, privado)}</span>;
  if (daysLate !== null) {
    return (
      <span style={{ color: 'var(--color-danger-300)', fontWeight: 500 }}>
        {daysLate === 1 ? '1 dia' : `${daysLate} dias`} de atraso
      </span>
    );
  }
  return <span style={{ color: 'var(--color-neutral-500)' }}>em aberto</span>;
}

/** Linha única e curta: "1/3 · 10/10 · resta R$ 1.000" (parcela) ou "vence 10/10 · fixa",
 * seguida do nome da lista quando houver.
 * A contagem de parcelas e o restante vêm do pai: nas filhas o backend pode devolver a contagem nula. */
function subtitle(debt: Debt, parent: Debt | undefined, listName: string | undefined, privado: boolean): string {
  const due = debt.dueDate ? dayjs(debt.dueDate).format('DD/MM') : null;
  if (!isInstallment(debt)) {
    return [due && `vence ${due}`, EXPENSE_TYPE_LABELS[debt.expenseType].toLowerCase(), listName].filter(Boolean).join(' · ');
  }
  const count = installmentCountOf(debt, parent) ?? '?';
  const rest = parent && `resta ${short(debtAmounts(parent).remaining, privado)}`;
  return [`${debt.installmentNumber}/${count}`, due, rest, listName].filter(Boolean).join(' · ');
}

interface DebtRowProps {
  debt: Debt;
  parent?: Debt;
  listName?: string;
  privado: boolean;
  daysLate: number | null;
  open: SwipeSide | null;
  onOpenChange: (side: SwipeSide | null) => void;
  onEdit: () => void;
  onPay: () => void;
  onDelete: () => void;
}

/** Ações por deslize (ver `debtSwipeActions`); tocar na linha também edita. */
function DebtRow({ debt, parent, listName, privado, daysLate, open, onOpenChange, onEdit, onPay, onDelete }: DebtRowProps) {
  const settled = isSettled(debt);

  const { startActions, endActions } = debtSwipeActions({ canPay: !settled, onPay, onEdit, onDelete });

  return (
    <SwipeableRow startActions={startActions} endActions={endActions} open={open} onOpenChange={onOpenChange}>
      <div
        role="button"
        tabIndex={0}
        onClick={onEdit}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onEdit()}
        style={{
          display: 'grid', gridTemplateColumns: '34px minmax(0, 1fr) auto', gap: 12, alignItems: 'center',
          padding: '11px 0', opacity: settled ? 0.55 : 1, cursor: 'pointer',
        }}
      >
        <div className="avatar-icon" style={{ width: 34, height: 34, fontSize: 16 }}>
          <i className={categoryIcon(debt.category)} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {debt.description}
          </div>
          <div
            style={{
              fontSize: 11.5, color: 'var(--color-neutral-500)', marginTop: 2,
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}
          >
            {subtitle(debt, parent, listName, privado)}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 14, fontWeight: 500, letterSpacing: '-0.01em' }}>
            {money(debtAmounts(debt).total, privado)}
          </div>
          <div style={{ fontSize: 11, marginTop: 2 }}><DebtTag debt={debt} privado={privado} daysLate={daysLate} /></div>
        </div>
      </div>
    </SwipeableRow>
  );
}

/** Cabeçalho recolhível de um grupo da lista ("Vencidos · 2 ... R$ 640"). */
function GroupHeader({ label, count, sum, late, open, onToggle }: {
  label: string; count: number; sum: string; late?: boolean; open?: boolean; onToggle?: () => void;
}) {
  const color = late ? 'var(--color-danger-300)' : undefined;
  const content = (
    <>
      <span className="section-kicker" style={{ display: 'flex', alignItems: 'center', gap: 6, color, fontWeight: late ? 600 : undefined }}>
        {onToggle && <i className={open ? 'ph ph-caret-down' : 'ph ph-caret-right'} style={{ fontSize: 11 }} />}
        {label}
        <span style={{ color: color ?? 'var(--color-neutral-500)' }}>· {count}</span>
      </span>
      <span style={{ fontSize: 12, color: 'var(--color-neutral-500)' }}>{sum}</span>
    </>
  );
  const style = {
    display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', width: '100%',
    padding: '0 0 6px', border: 0, background: 'transparent', color: 'inherit', fontFamily: 'inherit', textAlign: 'left',
  } as const;
  return onToggle
    ? <button onClick={onToggle} aria-expanded={open} style={{ ...style, cursor: 'pointer' }}>{content}</button>
    : <div style={style}>{content}</div>;
}

export function DebtsTab() {
  const { privado, togglePrivado, selected, openPay } = useFinanceMonth();
  const { year, month0 } = selected;
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [sort, setSort] = useState<SortKey>('due');
  const [search, setSearch] = useState('');
  // O Painel abre os débitos de uma categoria (`/debitos?categoria=FOOD`);
  // a URL só pré-seleciona — depois o filtro é estado local, como os demais.
  const [searchParams] = useSearchParams();
  const [sheetFilters, setSheetFilters] = useState<DebtSheetFilters>(() => {
    const parsed = schemas.DebtCategory.safeParse(searchParams.get(DEBTS_CATEGORY_PARAM));
    return { ...EMPTY_SHEET_FILTERS, category: parsed.success ? parsed.data : null };
  });
  const [showFilters, setShowFilters] = useState(false);
  // Grupo de quitadas: `null` = sem escolha do usuário — fechado, mas abre
  // sozinho durante uma busca para os resultados quitados não ficarem escondidos.
  const [settledOpen, setSettledOpen] = useState<boolean | null>(null);
  const [editing, setEditing] = useState<Debt | null>(null);
  const [deleting, setDeleting] = useState<Debt | null>(null);
  // Uma linha com ações à mostra por vez: abrir outra fecha a anterior.
  const [swiped, setSwiped] = useState<{ id: string; side: SwipeSide } | null>(null);
  const { data, isLoading, isError, error, refetch } = useFinanceDebts(buildFilters(year, month0));
  const { data: allLists } = useFinanceLists();
  const lists = useMemo(() => allLists ?? [], [allLists]);
  const listsById = useMemo(() => new Map(lists.map((l) => [l.id, l])), [lists]);
  const today = useMemo(() => dayjs().startOf('day'), []);

  const monthDebts = useMemo(() => data ?? [], [data]);

  // Só as listas com débito no mês, na ordem de criação que a API devolve.
  const monthLists = useMemo(() => {
    const used = new Set(monthDebts.flatMap((d) => (d.listId ? [d.listId] : [])));
    return lists.filter((l) => used.has(l.id));
  }, [monthDebts, lists]);

  // Só as categorias com débito no mês, na ordem do cadastro.
  const monthCategories = useMemo(() => {
    const used = new Set(monthDebts.map((d) => d.category));
    return DEBT_CATEGORY_OPTIONS.map((o) => o.value).filter((c) => used.has(c));
  }, [monthDebts]);

  // Lista/categoria sem débito no mês novo é desmarcada (cai para "todas").
  const activeSheet: DebtSheetFilters = useMemo(() => ({
    listId: monthLists.some((l) => l.id === sheetFilters.listId) ? sheetFilters.listId : null,
    expenseType: sheetFilters.expenseType,
    category: sheetFilters.category && monthCategories.includes(sheetFilters.category) ? sheetFilters.category : null,
  }), [sheetFilters, monthLists, monthCategories]);
  const sheetCount = countSheetFilters(activeSheet);

  const query = normalize(search.trim());
  const hasFilters = filter !== 'all' || sheetCount > 0;

  const clearFilters = () => {
    setFilter('all');
    setSheetFilters(EMPTY_SHEET_FILTERS);
    setSearch('');
  };

  // Também usado pelo sheet para prever quantos débitos um rascunho de filtros mostraria.
  const filterDebts = (f: DebtSheetFilters) => monthDebts.filter(
    (d) => matchesStatus(d, filter) && matchesSheet(d, f) && (query === '' || normalize(d.description).includes(query))
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const debts = useMemo(() => filterDebts(activeSheet), [monthDebts, filter, activeSheet, query]);

  // Chips dos filtros do sheet que estão valendo, cada um removível.
  const activeChips: { key: keyof DebtSheetFilters; label: string }[] = [
    activeSheet.listId !== null && { key: 'listId' as const, label: listsById.get(activeSheet.listId)?.name ?? 'Lista' },
    activeSheet.expenseType !== null && { key: 'expenseType' as const, label: EXPENSE_TYPE_LABELS[activeSheet.expenseType] },
    activeSheet.category !== null && { key: 'category' as const, label: DEBT_CATEGORY_LABELS[activeSheet.category] },
  ].filter((c): c is { key: keyof DebtSheetFilters; label: string } => Boolean(c));

  // Com "Quitadas" a lista é plana; nos outros status os não quitados são
  // agrupados por vencimento e as quitadas (em "Todas") vão para o fim, recolhidas.
  const flat = filter === 'settled';
  const openGroups = useMemo(
    () => (flat ? [] : groupByDue(debts.filter((d) => !isSettled(d)), today)),
    [debts, flat, today]
  );
  const settledDebts = useMemo(() => (flat ? [] : debts.filter(isSettled)), [debts, flat]);
  const showSettled = settledOpen ?? query !== '';
  const sumOf = (items: Debt[]) => items.reduce((s, d) => s + debtAmounts(d).total, 0);

  // Pais dos parcelamentos que aparecem no mês (total/restante da compra).
  const { parentsById } = useFinanceDebtParents(debts);

  const totals = debts.reduce(
    (acc, d) => {
      const { total, remaining } = debtAmounts(d);
      return { total: acc.total + total, remaining: acc.remaining + remaining };
    },
    { total: 0, remaining: 0 }
  );

  const countBy = {
    list: (id: string) => monthDebts.filter((d) => d.listId === id).length,
    expenseType: (t: ExpenseType) => monthDebts.filter((d) => d.expenseType === t).length,
    category: (c: DebtCategory) => monthDebts.filter((d) => d.category === c).length,
  };

  const renderRow = (d: Debt, late = false) => {
    const parent = parentOf(d, parentsById);
    return (
      <DebtRow
        key={d.id}
        debt={d}
        parent={parent}
        // Com uma lista filtrada o nome seria redundante em toda linha.
        listName={activeSheet.listId === null && d.listId ? listsById.get(d.listId)?.name : undefined}
        privado={privado}
        daysLate={late ? daysLateOf(d, today) : null}
        open={swiped?.id === d.id ? swiped.side : null}
        onOpenChange={(side) => setSwiped(side ? { id: d.id, side } : null)}
        onEdit={() => setEditing(d)}
        // O PaySheet é global (MainLayout) e parte da ocorrência do mês.
        onPay={() => openPay(occurrenceFromDebt(d, parent), year, month0)}
        onDelete={() => setDeleting(d)}
      />
    );
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 500, fontSize: 16 }}>Débitos</div>
        <button
          className="btn btn-ghost btn-icon"
          onClick={togglePrivado}
          aria-label={privado ? 'Mostrar valores' : 'Ocultar valores'}
          style={{ width: 34, height: 34, fontSize: 16 }}
        >
          <i className={privado ? 'ph ph-eye-slash' : 'ph ph-eye'} />
        </button>
      </div>

      <div style={{ marginTop: 16 }}>
        <MonthStepper />
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <div style={{ position: 'relative', flex: '1 1 auto', minWidth: 0 }}>
          <i
            className="ph ph-magnifying-glass"
            style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-neutral-500)', pointerEvents: 'none' }}
          />
          <input
            className="input"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar débito"
            aria-label="Buscar débito"
            style={{ paddingLeft: 32, height: 40 }}
          />
        </div>
        <button
          className={sheetCount > 0 ? 'btn btn-secondary pill-active' : 'btn btn-secondary'}
          onClick={() => setShowFilters(true)}
          aria-label={sheetCount > 0 ? `Filtros, ${sheetCount} ativos` : 'Filtros'}
          style={{ flex: '0 0 auto', height: 40, display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <i className="ph ph-sliders-horizontal" style={{ fontSize: 15 }} />
          Filtros
          {sheetCount > 0 && (
            <span
              style={{
                minWidth: 18, height: 18, borderRadius: 999, background: 'var(--color-accent-400)', color: 'var(--color-bg)',
                fontSize: 11, fontWeight: 600, display: 'grid', placeItems: 'center',
              }}
            >
              {sheetCount}
            </span>
          )}
        </button>
      </div>

      <div className="segmented" role="group" aria-label="Status" style={{ marginTop: 10 }}>
        {STATUS_OPTIONS.map((o) => (
          <button key={o.v} onClick={() => setFilter(o.v)} aria-pressed={filter === o.v}>
            {o.label}
          </button>
        ))}
      </div>

      {activeChips.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 10 }}>
          {activeChips.map((c) => (
            <button
              key={c.key}
              className="pill pill-active"
              onClick={() => setSheetFilters((f) => ({ ...f, [c.key]: null }))}
              aria-label={`Remover filtro ${c.label}`}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              {c.label}
              <i className="ph ph-x" style={{ fontSize: 11 }} />
            </button>
          ))}
          <button
            className="btn btn-ghost"
            onClick={() => setSheetFilters(EMPTY_SHEET_FILTERS)}
            style={{ fontSize: 12, padding: '4px 6px', color: 'var(--color-accent-300)' }}
          >
            Limpar
          </button>
        </div>
      )}

      <div
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
          marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--color-divider)',
        }}
      >
        <div style={{ fontSize: 12.5, color: 'var(--color-neutral-400)', minWidth: 0 }}>
          <span style={{ color: 'var(--color-text)', fontWeight: 500 }}>
            {debts.length === 1 ? '1 débito' : `${debts.length} débitos`}
          </span>
          {' · '}{short(totals.total, privado)}{' · falta '}
          <span style={{ color: 'var(--color-text)', fontWeight: 500 }}>{short(totals.remaining, privado)}</span>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--color-neutral-500)', flex: '0 0 auto' }}>
          <i className="ph ph-sort-ascending" style={{ fontSize: 13 }} aria-hidden />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label="Ordenar por"
            style={{
              border: 0, background: 'transparent', color: 'var(--color-accent-300)', fontFamily: 'inherit',
              fontSize: 12.5, cursor: 'pointer', colorScheme: 'dark',
            }}
          >
            {SORT_OPTIONS.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
          </select>
        </label>
      </div>

      <div style={{ marginTop: 14 }}>
        {isLoading ? (
          <div style={{ fontSize: 13, color: 'var(--color-neutral-500)', textAlign: 'center', padding: '24px 0' }}>Carregando…</div>
        ) : isError ? (
          <div style={{ textAlign: 'center', padding: '24px 0' }}>
            <div style={{ fontSize: 13, color: 'var(--color-accent-300)' }}>
              {error instanceof Error ? error.message : 'Erro ao carregar os débitos.'}
            </div>
            <button className="btn btn-secondary" onClick={() => refetch()} style={{ marginTop: 12 }}>
              Tentar de novo
            </button>
          </div>
        ) : debts.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--color-neutral-500)', textAlign: 'center', padding: '24px 0' }}>
            {query
              ? `Nenhum débito encontrado para "${search.trim()}".`
              : hasFilters
                ? 'Nenhum débito com esses filtros.'
                : `Nenhum débito em ${MESES_LONGOS[month0]}.`}
            {(hasFilters || query) && (
              <div>
                <button className="btn btn-secondary" onClick={clearFilters} style={{ marginTop: 12 }}>
                  Limpar filtros
                </button>
              </div>
            )}
          </div>
        ) : flat ? (
          sortDebts(debts, sort).map((d) => renderRow(d))
        ) : (
          <>
            {openGroups.map((g) => (
              <div key={g.key} style={{ marginBottom: 18 }}>
                <GroupHeader label={g.label} count={g.debts.length} sum={short(sumOf(g.debts), privado)} late={g.late} />
                {sortDebts(g.debts, sort).map((d) => renderRow(d, g.late))}
              </div>
            ))}
            {settledDebts.length > 0 && (
              <div>
                <GroupHeader
                  label="Quitadas"
                  count={settledDebts.length}
                  sum={short(sumOf(settledDebts), privado)}
                  open={showSettled}
                  onToggle={() => setSettledOpen(!showSettled)}
                />
                {showSettled && sortDebts(settledDebts, sort).map((d) => renderRow(d))}
              </div>
            )}
          </>
        )}
      </div>

      {showFilters && (
        <DebtFiltersSheet
          lists={monthLists}
          categories={monthCategories}
          countBy={countBy}
          value={activeSheet}
          resultCount={(draft) => filterDebts(draft).length}
          onApply={(next) => {
            setSheetFilters(next);
            setShowFilters(false);
          }}
          onClose={() => setShowFilters(false)}
        />
      )}

      {editing && (
        <DebtEditSheet
          debt={editing}
          parent={parentOf(editing, parentsById)}
          lists={lists}
          onClose={() => setEditing(null)}
        />
      )}

      {deleting && (
        <DebtDeleteSheet
          debt={deleting}
          parent={parentOf(deleting, parentsById)}
          privado={privado}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
