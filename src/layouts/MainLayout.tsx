import { Outlet, useLocation, useNavigate } from 'react-router';
import { FinanceMonthProvider } from '../finance/FinanceMonthContext';
import { PaySheet } from '../components/PaySheet';
import { DetailSheet } from '../components/DetailSheet';
import { MOBILE_NAV, NOVO_PATH } from './navItems';
import { Sidebar } from './Sidebar';

export function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const go = (path: string) => {
    navigate(path);
  };

  return (
    <FinanceMonthProvider>
      <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--color-bg)', color: 'var(--color-text)' }}>
        <Sidebar />

        {/* Sem topbar própria no mobile: o protótipo não tem uma barra de app
            acima do conteúdo — a saudação + toggle de privacidade (dentro de
            MesTab) já cumprem esse papel visualmente. */}
        <main style={{ flex: '1 1 auto', minWidth: 0, padding: '22px 26px 30px' }} className="controle-main">
          <div style={{ maxWidth: 720, margin: '0 auto' }}>
            <Outlet />
          </div>
        </main>

        <nav className="controle-bottom-tabs">
          {MOBILE_NAV.map((item) => {
            const active = location.pathname === item.path;
            if (item.path === NOVO_PATH) {
              return (
                <button
                  key={item.path}
                  onClick={() => go(item.path)}
                  aria-label="Novo lançamento"
                  aria-current={active ? 'page' : undefined}
                  style={{
                    justifySelf: 'center', alignSelf: 'center', width: 48, height: 48, borderRadius: 16, border: 0,
                    cursor: 'pointer', display: 'grid', placeItems: 'center', fontSize: 22,
                    background: active ? 'var(--color-accent-300)' : 'var(--color-accent-500)', color: 'var(--color-bg)',
                    boxShadow: '0 6px 16px rgba(0, 0, 0, 0.45)',
                  }}
                >
                  <i className="ph ph-plus" />
                </button>
              );
            }
            return (
              <button
                key={item.path}
                onClick={() => go(item.path)}
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, background: 'none',
                  border: 0, cursor: 'pointer', padding: '6px 0', fontFamily: 'var(--font-body)',
                  color: active ? 'var(--color-accent-300)' : 'var(--color-neutral-500)',
                }}
              >
                <i className={item.icon} style={{ fontSize: 20 }} />
                <span style={{ fontSize: 10.5 }}>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <PaySheet />
      <DetailSheet />
    </FinanceMonthProvider>
  );
}
