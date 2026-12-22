import React, { useState } from 'react';
import {
  Bell,
  Home,
  LogOut,
  MoreHorizontal,
  Package,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { ROLE_LABELS } from '../../utils/rbac';
import { NotificationDrawer } from '../../components/NotificationDrawer';
import { AdminHome } from './AdminHome';
import { AdminOrders } from './AdminOrders';
import { AdminWallet } from './AdminWallet';
import { AdminCustomers } from './AdminCustomers';
import { AdminMore, type MoreSub } from './AdminMore';
import { AdminVegetables } from './AdminVegetables';
import { AdminMandiCalculator } from './AdminMandiCalculator';
import { AdminPurchases } from './AdminPurchases';
import { AdminPacking } from './AdminPacking';
import { AdminStaff } from './AdminStaff';
import { AdminDues } from './AdminDues';
import { AdminReports } from './AdminReports';
import { AdminSettings } from './AdminSettings';

type MainSection = 'home' | 'orders' | 'wallet' | 'customers' | 'more';

export const AdminShell: React.FC<{ onSwitchToCustomer: () => void }> = ({
  onSwitchToCustomer,
}) => {
  const { state, currentUser, logout } = useApp();
  const [section, setSection] = useState<MainSection>('home');
  const [moreSub, setMoreSub] = useState<MoreSub>('menu');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);

  const pendingOrdersCount = state.orders.filter((o) => o.status === 'Placed').length;
  const pendingTopUpsCount = state.topUps.filter((t) => t.status === 'Pending').length;
  const unreadAdmin = state.notifications.filter(
    (n) => n.targetUserId === 'ADMIN' && !n.read
  ).length;

  const openOrder = (orderId: string) => {
    setSelectedOrderId(orderId);
    setSection('orders');
  };

  const goSection = (sec: MainSection) => {
    setSection(sec);
    if (sec === 'more') setMoreSub('menu');
  };

  const navItems: { id: MainSection; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'home', label: 'Home', icon: <Home size={20} /> },
    { id: 'orders', label: 'Orders', icon: <Package size={20} />, count: pendingOrdersCount },
    { id: 'wallet', label: 'Wallet', icon: <Wallet size={20} />, count: pendingTopUpsCount },
    { id: 'customers', label: 'Customers', icon: <Users size={20} /> },
    { id: 'more', label: 'More', icon: <MoreHorizontal size={20} /> },
  ];

  return (
    <div className="admin-shell">
      {/* Desktop Left Sidebar — EXACTLY 5 Main Sections */}
      <aside className="admin-sidebar" aria-label="Admin sidebar navigation">
        <div className="brand-inline" style={{ marginBottom: 20, padding: '0 4px' }}>
          <img src="/images/logo.jpg" alt="The Green Basket" />
          <div className="brand-inline-text">
            <strong>The Green Basket</strong>
            <span>{currentUser ? ROLE_LABELS[currentUser.role] : 'Admin'}</span>
          </div>
        </div>

        <nav className="stack-sm" style={{ flex: 1 }}>
          {navItems.map((it) => (
            <button
              key={it.id}
              type="button"
              className={`admin-nav-item ${section === it.id ? 'active' : ''}`}
              onClick={() => goSection(it.id)}
            >
              {it.icon}
              <span>{it.label}</span>
              {Boolean(it.count) && <span className="nav-count">{it.count}</span>}
            </button>
          ))}
        </nav>

        <div className="stack-sm" style={{ paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}>
          <button type="button" className="btn btn-secondary btn-sm btn-block" onClick={onSwitchToCustomer}>
            <ShoppingBag size={14} /> Customer View
          </button>
          <button type="button" className="btn btn-danger-outline btn-sm btn-block" onClick={logout}>
            <LogOut size={14} /> Logout
          </button>
        </div>
      </aside>

      <div className="admin-body">
        <header className="admin-topbar">
          <div className="brand-inline">
            <img src="/images/logo.jpg" alt="The Green Basket" style={{ width: 32, height: 32 }} />
            <div className="brand-inline-text">
              <strong>{state.settings.businessName} · Admin</strong>
              <span>{currentUser?.name} · {currentUser ? ROLE_LABELS[currentUser.role] : ''}</span>
            </div>
          </div>
          <div className="row-gap" style={{ flexShrink: 0 }}>
            <button type="button" className="icon-btn" onClick={() => setNotifOpen(true)} aria-label="Admin notifications">
              <Bell size={20} />
              {unreadAdmin > 0 && <span className="badge-dot">{unreadAdmin}</span>}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={logout}>
              <LogOut size={14} /> Out
            </button>
          </div>
        </header>

        <main className="admin-main">
          {section === 'home' && (
            <AdminHome
              onGoSection={goSection}
              onGoMore={(sub) => {
                setSection('more');
                setMoreSub(sub as MoreSub);
              }}
              onOpenOrder={openOrder}
            />
          )}
          {section === 'orders' && (
            <AdminOrders
              selectedOrderId={selectedOrderId}
              onSelectOrder={setSelectedOrderId}
            />
          )}
          {section === 'wallet' && <AdminWallet />}
          {section === 'customers' && <AdminCustomers />}
          {section === 'more' && moreSub === 'menu' && <AdminMore onOpen={setMoreSub} />}
          {section === 'more' && moreSub === 'vegetables' && (
            <AdminVegetables onBack={() => setMoreSub('menu')} />
          )}
          {section === 'more' && moreSub === 'mandi' && (
            <AdminMandiCalculator onBack={() => setMoreSub('menu')} />
          )}
          {section === 'more' && moreSub === 'purchases' && (
            <AdminPurchases onBack={() => setMoreSub('menu')} />
          )}
          {section === 'more' && moreSub === 'packing' && (
            <AdminPacking onBack={() => setMoreSub('menu')} />
          )}
          {section === 'more' && moreSub === 'staff' && (
            <AdminStaff onBack={() => setMoreSub('menu')} />
          )}
          {section === 'more' && moreSub === 'dues' && (
            <AdminDues onBack={() => setMoreSub('menu')} onOpenOrder={openOrder} />
          )}
          {section === 'more' && moreSub === 'reports' && (
            <AdminReports onBack={() => setMoreSub('menu')} />
          )}
          {section === 'more' && moreSub === 'settings' && (
            <AdminSettings onBack={() => setMoreSub('menu')} />
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav — EXACTLY 5 Main Sections */}
      <nav className="bottom-nav admin-bottom-nav" aria-label="Admin bottom navigation">
        {navItems.map((it) => (
          <button
            key={it.id}
            type="button"
            className={`bottom-nav-btn ${section === it.id ? 'active' : ''}`}
            onClick={() => goSection(it.id)}
          >
            {it.icon}
            {Boolean(it.count) && <span className="nav-badge">{it.count}</span>}
            <span>{it.label}</span>
          </button>
        ))}
      </nav>

      <NotificationDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        scope="ADMIN"
        onOpenOrder={openOrder}
        onOpenTopUp={() => setSection('wallet')}
      />
    </div>
  );
};
