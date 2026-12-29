import { useLocation, useNavigate } from 'react-router';
import { useAuth } from '../contexts/AuthContext';
import { PRIMARY_NAV, SECONDARY_NAV, type NavItem } from './navItems';

function NavButton({ item, active, onClick }: { item: NavItem; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 9, border: 0, cursor: 'pointer', textAlign: 'left',
        borderRadius: 'var(--radius-md)', padding: '8px 9px', fontSize: 13, fontFamily: 'var(--font-body)',
        background: active ? 'var(--color-accent-900)' : 'transparent',
        color: active ? 'var(--color-accent-200)' : 'var(--color-neutral-400)',
      }}
    >
      <i className={item.icon} style={{ fontSize: 16 }} />
      <span>{item.label}</span>
    </button>
  );
}

/** Menu lateral do desktop; no mobile fica escondido (ver MainLayout.css). */
export function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside
      className="controle-sider"
      style={{
        width: 200, flex: '0 0 auto', borderRight: '1px solid var(--color-divider)',
        padding: '20px 14px', display: 'flex', flexDirection: 'column', gap: 4,
        position: 'sticky', top: 0, height: '100vh', overflowY: 'auto',
      }}
    >
      <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 500, fontSize: 14, padding: '0 8px 16px' }}>
        Controle
      </div>
      {PRIMARY_NAV.map((item) => (
        <NavButton key={item.path} item={item} active={location.pathname === item.path} onClick={() => navigate(item.path)} />
      ))}
      <div className="hr" />
      {SECONDARY_NAV.map((item) => (
        <NavButton key={item.path} item={item} active={location.pathname === item.path} onClick={() => navigate(item.path)} />
      ))}
      <div style={{ marginTop: 'auto', paddingTop: 16, borderTop: '1px solid var(--color-divider)' }}>
        <div style={{ fontSize: 12, color: 'var(--color-neutral-400)', padding: '0 8px 8px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {user?.name || 'Usuário'}
        </div>
        <NavButton item={{ path: '__logout', label: 'Sair', icon: 'ph ph-sign-out' }} active={false} onClick={handleLogout} />
      </div>
    </aside>
  );
}
