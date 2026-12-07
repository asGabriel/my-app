import type { DebtCategory, ExpenseType } from '../api';

/** Filtros raros da aba Débitos, editados no `DebtFiltersSheet`; status e
 * busca ficam direto na tela. */
export interface DebtSheetFilters {
  /** `id` da lista, ou `null` para todas. */
  listId: string | null;
  expenseType: ExpenseType | null;
  category: DebtCategory | null;
}

export const EMPTY_SHEET_FILTERS: DebtSheetFilters = { listId: null, expenseType: null, category: null };

export function countSheetFilters(f: DebtSheetFilters): number {
  return [f.listId, f.expenseType, f.category].filter((v) => v !== null).length;
}
