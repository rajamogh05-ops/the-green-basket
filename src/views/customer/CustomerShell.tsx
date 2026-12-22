import React, { useState } from 'react';
import {
  Bell,
  Home,
  LayoutGrid,
  Package,
  ShoppingCart,
  User,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { formatINR } from '../../utils/format';
import { NotificationDrawer } from '../../components/NotificationDrawer';
import { CustomerHome } from './CustomerHome';
import { CustomerCategories } from './CustomerCategories';
import { CustomerCart } from './CustomerCart';
import { CustomerWallet } from './CustomerWallet';
import { CustomerOrders } from './CustomerOrders';
import { CustomerProfile } from './CustomerProfile';

type Tab = 'home' | 'categories' | 'cart' | 'wallet' | 'orders' | 'profile';

export const CustomerShell: React.FC<{ onSwitchToAdmin?: () => void }> = ({
  onSwitchToAdmin,
}) => {
  const { state, currentUser } = useApp();
  const [tab, setTab] = useState<Tab>('home');
  const [notifOpen, setNotifOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const unread = state.notifications.filter(
    (n) => n.targetUserId === currentUser?.id && !n.read
  ).length;
  const cartCount = state.cart.length;

  const openOrder = (orderId: string) => {
    setSelectedOrderId(orderId);
    setTab('orders');
  };

  return (
    <div className="cust-shell">
      <header className="cust-topbar">
        <div className="cust-topbar-inner">
          <button
            type="button"
            className="brand-inline"
            onClick={() => setTab('home')}
            style={{ textAlign: 'left' }}
          >
            <img src="/images/logo.jpg" alt="The Green Basket" />
            <span className="brand-inline-text">
              <strong>The Green Basket</strong>
              <span>{currentUser?.society || 'Community Mandi'}</span>
            </span>
          </button>

          <nav className="cust-desktop-nav" aria-label="Main navigation">
            <button type="button" className={tab === 'home' ? 'active' : ''} onClick={() => setTab('home')}>
              <Home size={16} /> Home
            </button>
            <button type="button" className={tab === 'categories' ? 'active' : ''} onClick={() => setTab('categories')}>
              <LayoutGrid size={16} /> Categories
            </button>
            <button type="button" className={tab === 'orders' ? 'active' : ''} onClick={() => setTab('orders')}>
              <Package size={16} /> Orders
            </button>
            <button type="button" className={tab === 'wallet' ? 'active' : ''} onClick={() => setTab('wallet')}>
              <Wallet size={16} /> Wallet
            </button>
            <button type="button" className={tab === 'cart' ? 'active' : ''} onClick={() => setTab('cart')}>
              <ShoppingCart size={16} /> Cart {cartCount > 0 && `(${cartCount})`}
            </button>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              className="wallet-chip tabular"
              onClick={() => setTab('wallet')}
              aria-label="Open wallet"
            >
              <Wallet size={14} /> {formatINR(currentUser?.walletBalance ?? 0)}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setNotifOpen(true)}
              aria-label="Open notifications"
            >
              <Bell size={20} />
              {unread > 0 && <span className="badge-dot">{unread}</span>}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setTab('profile')}
              aria-label="Open profile"
            >
              <User size={20} />
            </button>
          </div>
        </div>
      </header>

      <main className="cust-main">
        {tab === 'home' && (
          <CustomerHome onNavigate={setTab} onSelectOrder={openOrder} />
        )}
        {tab === 'categories' && <CustomerCategories />}
        {tab === 'cart' && (
          <CustomerCart
            onGoWallet={() => setTab('wallet')}
            onOrderPlaced={openOrder}
            onBrowse={() => setTab('home')}
          />
        )}
        {tab === 'wallet' && <CustomerWallet />}
        {tab === 'orders' && (
          <CustomerOrders
            selectedOrderId={selectedOrderId}
            onSelectOrder={setSelectedOrderId}
            onGoWallet={() => setTab('wallet')}
          />
        )}
        {tab === 'profile' && <CustomerProfile onSwitchToAdmin={onSwitchToAdmin} />}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="bottom-nav cust-bottom-nav" aria-label="Customer bottom navigation">
        <button
          type="button"
          className={`bottom-nav-btn ${tab === 'home' ? 'active' : ''}`}
          onClick={() => setTab('home')}
        >
          <Home size={20} />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-btn ${tab === 'categories' ? 'active' : ''}`}
          onClick={() => setTab('categories')}
        >
          <LayoutGrid size={20} />
          <span>Browse</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-btn ${tab === 'cart' ? 'active' : ''}`}
          onClick={() => setTab('cart')}
        >
          <ShoppingCart size={20} />
          {cartCount > 0 && <span className="nav-badge">{cartCount}</span>}
          <span>Cart</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-btn ${tab === 'wallet' ? 'active' : ''}`}
          onClick={() => setTab('wallet')}
        >
          <Wallet size={20} />
          <span>Wallet</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-btn ${tab === 'orders' ? 'active' : ''}`}
          onClick={() => setTab('orders')}
        >
          <Package size={20} />
          <span>Orders</span>
        </button>
      </nav>

      <NotificationDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        scope={currentUser?.id || ''}
        onOpenOrder={openOrder}
        onOpenTopUp={() => setTab('wallet')}
      />
    </div>
  );
};
