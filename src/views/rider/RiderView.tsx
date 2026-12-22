import React from 'react';
import { Banknote, CheckCircle2, LogOut, MapPin, Phone, Truck } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { formatINR, formatWeight } from '../../utils/format';
import { OrderStatusBadge } from '../../components/StatusBadge';

export const RiderView: React.FC = () => {
  const { state, currentUser, setOrderStatus, confirmCashCollected, logout } = useApp();

  // Strict RBAC: Riders ONLY see their own assigned deliveries — NO financial dashboard or reports!
  const assigned = state.orders.filter(
    (o) =>
      o.assignedRiderId === currentUser?.id &&
      o.status !== 'Cancelled'
  );

  const active = assigned.filter((o) => o.status !== 'Delivered');
  const delivered = assigned.filter((o) => o.status === 'Delivered');
  const cashToCollectTotal = active
    .filter((o) => o.adjustment.status === 'Cash Collection Pending')
    .reduce((s, o) => s + o.adjustment.difference, 0);

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg-canvas)' }}>
      <header className="rider-banner">
        <div className="rider-banner-inner">
          <div>
            <div style={{ fontSize: '0.78rem', opacity: 0.85 }}>The Green Basket · Delivery Staff</div>
            <h1 style={{ fontSize: '1.22rem', fontWeight: 700 }}>{currentUser?.name}</h1>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            style={{ background: 'rgba(255,255,255,0.18)', color: '#fff' }}
            onClick={logout}
          >
            <LogOut size={15} /> Logout
          </button>
        </div>
      </header>

      <main style={{ maxWidth: 720, margin: '0 auto', padding: '16px 14px calc(28px + var(--safe-bottom))' }} className="stack-md animate-in">
        <div className="kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">Active Deliveries</span>
            <strong className="kpi-value tabular">{active.length}</strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Cash Diff to Collect</span>
            <strong className="kpi-value tabular" style={{ color: cashToCollectTotal > 0 ? 'var(--amber-700)' : undefined }}>
              {formatINR(cashToCollectTotal)}
            </strong>
            <span className="kpi-sub">Final-bill difference only</span>
          </div>
        </div>

        <section className="stack-sm">
          <h2 style={{ fontSize: '1.02rem', fontWeight: 700 }}>Assigned Active Deliveries ({active.length})</h2>
          {active.length === 0 ? (
            <div className="card empty-state">
              <Truck size={32} />
              <h4>No pending deliveries</h4>
              <p>Assigned baskets will appear here automatically.</p>
            </div>
          ) : (
            active.map((ord) => (
              <div key={ord.id} className="card stack-sm">
                <div className="row-between">
                  <div>
                    <strong style={{ fontSize: '1rem' }}>{ord.orderNumber} · {ord.flatNumber}</strong>
                    <div className="secondary" style={{ fontSize: '0.86rem' }}>{ord.customerName}</div>
                  </div>
                  <OrderStatusBadge status={ord.status} />
                </div>

                <div style={{ fontSize: '0.84rem', display: 'flex', gap: 6, color: 'var(--ink-secondary)' }}>
                  <MapPin size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{ord.deliveryAddress}</span>
                </div>
                {ord.deliveryInstructions && (
                  <div className="callout callout-info" style={{ padding: '8px 10px', fontSize: '0.82rem' }}>
                    Note: {ord.deliveryInstructions}
                  </div>
                )}

                <div style={{ fontSize: '0.82rem', background: 'var(--bg-canvas)', padding: 10, borderRadius: 8 }}>
                  <strong>Packed Items ({ord.items.length}):</strong>{' '}
                  {ord.items.map((i) => `${i.name} (${formatWeight(i.actualWeightGrams ?? i.orderedWeightGrams)})`).join(', ')}
                </div>

                {/* ONLY Additional Difference Cash Collection — Never Full Order COD */}
                {ord.adjustment.status === 'Cash Collection Pending' && (
                  <div className="callout callout-warn" style={{ alignItems: 'center' }}>
                    <Banknote size={18} />
                    <div style={{ flex: 1 }}>
                      <strong>Collect {formatINR(ord.adjustment.difference)} Cash</strong>
                      <div style={{ fontSize: '0.78rem' }}>
                        Additional final-bill difference ONLY (main order is already prepaid).
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => confirmCashCollected(ord.id)}
                    >
                      Confirm Received
                    </button>
                  </div>
                )}

                <div className="row-gap">
                  <a href={`tel:${ord.customerPhone.replace(/\s/g, '')}`} className="btn btn-secondary btn-sm">
                    <Phone size={14} /> Call Customer
                  </a>
                  {ord.status !== 'Out for Delivery' && (
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => setOrderStatus(ord.id, 'Out for Delivery')}
                    >
                      Start Delivery
                    </button>
                  )}
                  {ord.status === 'Out for Delivery' && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={ord.adjustment.status === 'Cash Collection Pending'}
                      onClick={() => setOrderStatus(ord.id, 'Delivered')}
                    >
                      <CheckCircle2 size={14} /> Mark Delivered
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </section>

        {delivered.length > 0 && (
          <section className="card stack-sm">
            <h2 className="card-title">Completed Deliveries ({delivered.length})</h2>
            {delivered.map((ord) => (
              <div key={ord.id} className="row-between" style={{ fontSize: '0.86rem', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 6 }}>
                <span><strong>{ord.orderNumber}</strong> · {ord.customerName} ({ord.flatNumber})</span>
                <span className="pill pill-green">Delivered</span>
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
};
