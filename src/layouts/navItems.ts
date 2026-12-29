export interface NavItem {
  path: string;
  label: string;
  icon: string;
}

export const NOVO_PATH = '/novo';
export const TASKS_PATH = '/tarefas';

export const PRIMARY_NAV: NavItem[] = [
  { path: '/', label: 'Mês', icon: 'ph ph-calendar-dots' },
  { path: '/parcelas', label: 'Parcelas', icon: 'ph ph-chart-donut' },
  { path: '/painel', label: 'Painel', icon: 'ph ph-chart-bar' },
  { path: '/debitos', label: 'Débitos', icon: 'ph ph-list-bullets' },
  { path: NOVO_PATH, label: 'Novo', icon: 'ph ph-plus-circle' },
];

/** No mobile o "Novo" vira o botão "+" no centro da barra de abas. */
export const MOBILE_NAV: NavItem[] = ['/', '/parcelas', NOVO_PATH, '/painel', '/debitos']
  .map((path) => PRIMARY_NAV.find((item) => item.path === path)!);

// Extrato, Cadastros e Configurações removidos do menu por hora
// (a pedido do Gabriel) — as telas continuam no repo, só não estão roteadas
// (ver routes/index.tsx). Para trazer de volta, restaurar os itens aqui e
// as rotas correspondentes.

/** Fora de finanças. No mobile, Tarefas é aberta pelo atalho da tela Mês. */
export const SECONDARY_NAV: NavItem[] = [
  { path: TASKS_PATH, label: 'Tarefas', icon: 'ph ph-list-checks' },
];
