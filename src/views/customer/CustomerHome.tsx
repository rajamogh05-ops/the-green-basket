import React, { useMemo, useState } from 'react';
import { ArrowRight, Search, AlertTriangle, Wallet, Package, Leaf } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { formatDateShort, formatINR } from '../../utils/format';
import { OrderStatusBadge } from '../../components/StatusBadge';
import { ProductCard } from './ProductCard';

interface Props {
  onNavigate: (tab: 'home' | 'categories' | 'cart' | 'wallet' | 'orders' | 'profile') => void;
  onSelectOrder: (orderId: string) => void;
}

export const CustomerHome: React.FC<Props> = ({ onNavigate, onSelectOrder }) => {
  const { state, currentUser } = useApp();
  const [search, setSearch] = useState('');
  const [activeCat, setActiveCat] = useState<string>('all');

  const myOrders = useMemo(
    () => state.orders.filter((o) => o.customerId === currentUser?.id),
    [state.orders, currentUser?.id]
  );

  const activeOrder = myOrders.find(
    (o) => o.status !== 'Delivered' && o.status !== 'Cancelled'
  );
  const dueOrder = myOrders.find(
    (o) => o.adjustment.status === 'Pending Customer Approval'
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products.filter((p) => {
      if (activeCat !== 'all' && p.categoryId !== activeCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.hindiName.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [state.products, search, activeCat]);

  const featured = useMemo(() => state.products.filter((p) => p.featured), [state.products]);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = currentUser?.name.split(' ')[0] || 'Neighbour';

  return (
    <div className="stack-lg animate-in">
      {/* Attention Banner if Additional Final-Bill Adjustment is Pending */}
      {dueOrder && (
        <button
          type="button"
          className="callout callout-warn"
          style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
          onClick={() => onSelectOrder(dueOrder.id)}
        >
          <AlertTriangle size={18} />
          <div style={{ flex: 1 }}>
            <strong>
              Action needed: Pay additional {formatINR(dueOrder.adjustment.difference)} for{' '}
              {dueOrder.orderNumber}
            </strong>
            <div style={{ fontSize: '0.82rem', marginTop: 2 }}>
              Final packed bill is {formatINR(dueOrder.actualFinalBill ?? 0)} vs{' '}
              {formatINR(dueOrder.estimatedBill)} estimated. Choose wallet or cash to rider.
            </div>
          </div>
          <ArrowRight size={18} />
        </button>
      )}

      {/* Hero Section */}
      <section className="hero-card">
        <div className="hero-content">
          <div className="hero-eyebrow">
            {greeting}, {firstName} · {currentUser?.flatNumber || currentUser?.society}
          </div>
          <h1 className="hero-title">Fresh mandi vegetables, bought together for your society.</h1>
          <p className="secondary" style={{ fontSize: '0.9rem', marginBottom: 14 }}>
            {state.settings.deliverySlotText}. Hand-sorted, weighed honestly, and adjusted to the
            exact packed weight.
          </p>
          <div className="row-gap">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('wallet')}>
              <Wallet size={15} /> Wallet: <span className="tabular">{formatINR(currentUser?.walletBalance ?? 0)}</span>
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('categories')}>
              Browse all vegetables
            </button>
          </div>
        </div>
        <div className="hero-media">
          <img src="/images/hero.jpg" alt="Fresh Indian farm vegetables in a woven bamboo basket" />
        </div>
      </section>

      {/* Active Order Strip */}
      {activeOrder && (
        <section className="card">
          <div className="row-between">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: 'var(--green-50)',
                  color: 'var(--green-700)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Package size={18} />
              </div>
              <div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>
                  Active Order · {activeOrder.orderNumber}
                </div>
                <div className="muted" style={{ fontSize: '0.78rem' }}>
                  {activeOrder.items.length} items · Est. {formatINR(activeOrder.estimatedBill)}
                </div>
              </div>
            </div>
            <div className="row-gap">
              <OrderStatusBadge status={activeOrder.status} />
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => onSelectOrder(activeOrder.id)}
              >
                View
              </button>
            </div>
          </div>
          <div className="status-stepper" aria-hidden="true">
            {['Placed', 'Confirmed', 'Preparing', 'Packed', 'Out for Delivery', 'Delivered'].map(
              (s, i, arr) => {
                const idx = arr.indexOf(activeOrder.status);
                return <div key={s} className={`step-seg ${i <= idx ? 'done' : ''}`} />;
              }
            )}
          </div>
        </section>
      )}

      {/* Search + Categories */}
      <section className="stack-sm">
        <div className="search-box">
          <Search size={18} className="search-icon" />
          <input
            id="cust-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tomatoes, टमाटर, palak, onion, aloo…"
            aria-label="Search vegetables"
          />
        </div>

        <div className="chip-row" role="tablist" aria-label="Vegetable categories">
          <button
            type="button"
            className={`chip ${activeCat === 'all' ? 'active' : ''}`}
            onClick={() => setActiveCat('all')}
          >
            All ({state.products.length})
          </button>
          {state.categories
            .filter((c) => c.isActive)
            .map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`chip ${activeCat === cat.id ? 'active' : ''}`}
                onClick={() => setActiveCat(cat.id)}
              >
                {cat.name}
              </button>
            ))}
        </div>
      </section>

      {/* Featured Highlight when viewing All with no search */}
      {activeCat === 'all' && !search.trim() && (
        <section>
          <div className="row-between" style={{ marginBottom: 12 }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Leaf size={17} color="var(--green-700)" /> Today’s Fresh Picks
            </h2>
            <span className="muted" style={{ fontSize: '0.78rem' }}>Wholesale society rates</span>
          </div>
          <div className="product-grid">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Daily Prices / Full Filtered Catalogue */}
      <section>
        <div className="row-between" style={{ marginBottom: 12 }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
            {activeCat === 'all'
              ? search.trim()
                ? `Search results (${filteredProducts.length})`
                : 'Daily Mandi Price Catalogue'
              : state.categories.find((c) => c.id === activeCat)?.name || 'Vegetables'}
          </h2>
          <span className="muted" style={{ fontSize: '0.78rem' }}>
            {filteredProducts.length} items
          </span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="card empty-state">
            <Search size={28} />
            <h4>No vegetables found</h4>
            <p>Try searching by English or Hindi name (e.g., tomato or आलू).</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSearch('');
                setActiveCat('all');
              }}
            >
              Reset filter
            </button>
          </div>
        ) : (
          <div className="product-grid">
            {filteredProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* Recent Orders */}
      {myOrders.length > 0 && (
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Orders</h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('orders')}
            >
              View all
            </button>
          </div>
          <div className="stack-sm">
            {myOrders.slice(0, 3).map((ord) => (
              <button
                key={ord.id}
                type="button"
                onClick={() => onSelectOrder(ord.id)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-canvas)',
                  textAlign: 'left',
                  gap: 10,
                }}
              >
                <div>
                  <strong style={{ fontSize: '0.88rem' }}>{ord.orderNumber}</strong>
                  <div className="muted" style={{ fontSize: '0.76rem' }}>
                    {formatDateShort(ord.createdAt)} · {ord.items.length} items
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="tabular" style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                    {formatINR(ord.actualFinalBill ?? ord.estimatedBill)}
                  </div>
                  <OrderStatusBadge status={ord.status} />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
