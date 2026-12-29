import { Outlet } from 'react-router';
import { Sidebar } from './Sidebar';

/** Shell da área de Tarefas. Separado do MainLayout, que carrega os dados de
 * finanças e tem a barra de abas delas no mobile. */
export function TasksLayout() {
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--color-bg)', color: 'var(--color-text)' }}>
      <Sidebar />
      <main style={{ flex: '1 1 auto', minWidth: 0, padding: '22px 26px 30px' }} className="controle-main">
        <div style={{ maxWidth: 720, margin: '0 auto' }}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
