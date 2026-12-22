import React from 'react';
import { ArrowRight, Calculator, ClipboardList, ShoppingBasket } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { formatINR, isSameDay, todayISO } from '../../utils/format';
import { OrderStatusBadge } from '../../components/StatusBadge';

interface Props {
  onGoSection: (section: 'home' | 'orders' | 'wallet' | 'customers' | 'more') => void;
  onGoMore: (sub: string) => void;
  onOpenOrder: (orderId: string) => void;
}

export const AdminHome: React.FC<Props> = ({ onGoSection, onGoMore, onOpenOrder }) => {
  const { state } = useApp();
  const today = todayISO();

  const todaysOrders = state.orders.filter((o) => isSameDay(o.createdAt, today));
  const pendingOrders = state.orders.filter(
    (o) => o.status === 'Placed' || o.status === 'Confirmed' || o.status === 'Preparing'
  );
  const completedOrders = state.orders.filter((o) => o.status === 'Delivered');
  const todaysSales = todaysOrders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((s, o) => s + (o.actualFinalBill ?? o.estimatedBill), 0);

  const pendingTopUps = state.topUps.filter((t) => t.status === 'Pending');
  const pendingAdjustments = state.orders.filter(
    (o) =>
      o.adjustment.status === 'Pending Customer Approval' ||
      (o.actualFinalBill !== null && o.adjustment.difference < 0 && o.adjustment.status !== 'Refunded')
  );
  const cashDuesOrders = state.orders.filter(
    (o) => o.adjustment.status === 'Cash Collection Pending'
  );
  const cashDuesTotal = cashDuesOrders.reduce((s, o) => s + o.adjustment.difference, 0);
  const customers = state.users.filter((u) => u.role === 'customer');
  const totalWalletLiability = customers.reduce((s, u) => s + u.walletBalance, 0);

  return (
    <div className="stack-lg animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Owner Dashboard</h1>
          <p className="muted" style={{ fontSize: '0.85rem' }}>
            {state.settings.businessName} · Today’s community summary
          </p>
        </div>
        <div className="row-gap">
          <button type="button" className="btn btn-soft btn-sm" onClick={() => onGoMore('mandi')}>
            <Calculator size={15} /> Mandi Calculator
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onGoMore('packing')}>
            <ClipboardList size={15} /> Packing Lists
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="kpi-grid">
        <button type="button" className="kpi-card clickable" onClick={() => onGoSection('orders')}>
          <span className="kpi-label">Today’s Orders</span>
          <strong className="kpi-value tabular">{todaysOrders.length}</strong>
          <span className="kpi-sub">{pendingOrders.length} active · {completedOrders.length} delivered</span>
        </button>
        <button type="button" className="kpi-card clickable" onClick={() => onGoMore('reports')}>
          <span className="kpi-label">Today’s Sales (Excl. Top-ups)</span>
          <strong className="kpi-value tabular">{formatINR(todaysSales)}</strong>
          <span className="kpi-sub">Order value only</span>
        </button>
        <button type="button" className="kpi-card clickable" onClick={() => onGoSection('wallet')}>
          <span className="kpi-label">Pending Top-Ups</span>
          <strong className="kpi-value tabular" style={{ color: pendingTopUps.length > 0 ? 'var(--amber-700)' : undefined }}>
            {pendingTopUps.length}
          </strong>
          <span className="kpi-sub">
            {formatINR(pendingTopUps.reduce((s, t) => s + t.amount, 0))} awaiting check
          </span>
        </button>
        <button type="button" className="kpi-card clickable" onClick={() => onGoMore('dues')}>
          <span className="kpi-label">Pending Adjustments</span>
          <strong className="kpi-value tabular" style={{ color: pendingAdjustments.length > 0 ? 'var(--amber-700)' : undefined }}>
            {pendingAdjustments.length}
          </strong>
          <span className="kpi-sub">Refunds & extra bill requests</span>
        </button>
        <button type="button" className="kpi-card clickable" onClick={() => onGoMore('dues')}>
          <span className="kpi-label">Cash Dues (Diff Only)</span>
          <strong className="kpi-value tabular">{formatINR(cashDuesTotal)}</strong>
          <span className="kpi-sub">{cashDuesOrders.length} order{cashDuesOrders.length === 1 ? '' : 's'} with rider</span>
        </button>
        <button type="button" className="kpi-card clickable" onClick={() => onGoSection('customers')}>
          <span className="kpi-label">Total Customers</span>
          <strong className="kpi-value tabular">{customers.length}</strong>
          <span className="kpi-sub">Wallet balances: {formatINR(totalWalletLiability)}</span>
        </button>
        <button type="button" className="kpi-card clickable" onClick={() => onGoMore('vegetables')}>
          <span className="kpi-label">Vegetables Listed</span>
          <strong className="kpi-value tabular">{state.products.length}</strong>
          <span className="kpi-sub">{state.categories.length} categories</span>
        </button>
        <button type="button" className="kpi-card clickable" onClick={() => onGoMore('purchases')}>
          <span className="kpi-label">Mandi Spend Today</span>
          <strong className="kpi-value tabular">
            {formatINR(
              state.purchases
                .filter((p) => p.purchaseDate === today)
                .reduce((s, p) => s + p.totalPurchaseCost, 0)
            )}
          </strong>
          <span className="kpi-sub">Wholesale purchases</span>
        </button>
      </div>

      {/* Attention Queue */}
      <div className="form-grid-2" style={{ alignItems: 'start' }}>
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Recent & Pending Orders</h2>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onGoSection('orders')}>
              All <ArrowRight size={14} />
            </button>
          </div>
          <div className="stack-sm">
            {state.orders.slice(0, 5).map((ord) => (
              <button
                key={ord.id}
                type="button"
                onClick={() => onOpenOrder(ord.id)}
                style={{
                  width: '100%',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px',
                  borderRadius: 10,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-canvas)',
                  textAlign: 'left',
                }}
              >
                <div>
                  <strong style={{ fontSize: '0.88rem' }}>
                    {ord.orderNumber} · {ord.customerName}
                  </strong>
                  <div className="muted" style={{ fontSize: '0.75rem' }}>
                    {ord.flatNumber} · {ord.items.length} items
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="tabular" style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                    {formatINR(ord.actualFinalBill ?? ord.estimatedBill)}
                  </div>
                  <OrderStatusBadge status={ord.status} />
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Wallet Top-Up Queue</h2>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onGoSection('wallet')}>
              Verify <ArrowRight size={14} />
            </button>
          </div>
          {pendingTopUps.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 12px' }}>
              <ShoppingBasket size={28} />
              <p style={{ marginBottom: 0 }}>No pending manual UPI requests.</p>
            </div>
          ) : (
            <div className="stack-sm">
              {pendingTopUps.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onGoSection('wallet')}
                  style={{
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px',
                    borderRadius: 10,
                    border: '1px solid var(--amber-border)',
                    background: 'var(--amber-50)',
                    textAlign: 'left',
                  }}
                >
                  <div>
                    <strong style={{ fontSize: '0.88rem' }}>{t.userName}</strong>
                    <div className="muted" style={{ fontSize: '0.75rem' }}>
                      UTR: {t.utr}
                    </div>
                  </div>
                  <div className="tabular" style={{ fontWeight: 700, color: 'var(--amber-700)' }}>
                    {formatINR(t.amount)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
