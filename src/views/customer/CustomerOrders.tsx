import React, { useMemo, useState } from 'react';
import { Package, Wallet, Banknote, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import type { Order } from '../../types';
import { formatDateTime, formatINR, formatWeight } from '../../utils/format';
import {
  AdjustmentStatusBadge,
  OrderStatusBadge,
  PaymentStatusBadge,
} from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';

interface Props {
  selectedOrderId: string | null;
  onSelectOrder: (id: string | null) => void;
  onGoWallet: () => void;
}

export const CustomerOrders: React.FC<Props> = ({
  selectedOrderId,
  onSelectOrder,
  onGoWallet,
}) => {
  const { state, currentUser, payAdditionalViaWallet, selectCashForDifference } = useApp();
  const [filter, setFilter] = useState<'all' | 'active' | 'done' | 'cancelled'>('all');

  const myOrders = useMemo(
    () =>
      state.orders
        .filter((o) => o.customerId === currentUser?.id)
        .filter((o) => {
          if (filter === 'active') return o.status !== 'Delivered' && o.status !== 'Cancelled';
          if (filter === 'done') return o.status === 'Delivered';
          if (filter === 'cancelled') return o.status === 'Cancelled';
          return true;
        }),
    [state.orders, currentUser?.id, filter]
  );

  const selected: Order | undefined = state.orders.find(
    (o) => o.id === selectedOrderId && o.customerId === currentUser?.id
  );

  const insufficientForDiff =
    selected &&
    selected.adjustment.difference > 0 &&
    (currentUser?.walletBalance ?? 0) < selected.adjustment.difference;

  return (
    <div className="stack-md animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Orders</h1>
          <p className="muted" style={{ fontSize: '0.84rem' }}>
            Real-time order tracking & final-bill adjustments
          </p>
        </div>
      </div>

      <div className="chip-row">
        {[
          { k: 'all', label: 'All' },
          { k: 'active', label: 'Active' },
          { k: 'done', label: 'Delivered' },
          { k: 'cancelled', label: 'Cancelled' },
        ].map((c) => (
          <button
            key={c.k}
            type="button"
            className={`chip ${filter === c.k ? 'active' : ''}`}
            onClick={() => setFilter(c.k as typeof filter)}
          >
            {c.label}
          </button>
        ))}
      </div>

      {myOrders.length === 0 ? (
        <div className="card empty-state">
          <Package size={36} />
          <h4>No orders in this view</h4>
          <p>Placed community orders will appear here with live status updates.</p>
        </div>
      ) : (
        <div className="stack-sm">
          {myOrders.map((ord) => (
            <button
              key={ord.id}
              type="button"
              className="card"
              style={{ width: '100%', textAlign: 'left' }}
              onClick={() => onSelectOrder(ord.id)}
            >
              <div className="row-between">
                <div>
                  <strong style={{ fontSize: '0.96rem' }}>{ord.orderNumber}</strong>
                  <div className="muted" style={{ fontSize: '0.76rem' }}>
                    {formatDateTime(ord.createdAt)} · {ord.items.length} vegetables
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="tabular" style={{ fontWeight: 700, fontSize: '1rem' }}>
                    {formatINR(ord.actualFinalBill ?? ord.estimatedBill)}
                  </div>
                  {ord.actualFinalBill !== null && ord.actualFinalBill !== ord.estimatedBill && (
                    <div className="muted" style={{ fontSize: '0.72rem' }}>
                      Est. {formatINR(ord.estimatedBill)}
                    </div>
                  )}
                </div>
              </div>

              <div className="row-gap" style={{ marginTop: 10 }}>
                <OrderStatusBadge status={ord.status} />
                <PaymentStatusBadge status={ord.paymentStatus} />
                {ord.adjustment.status === 'Pending Customer Approval' && (
                  <span className="pill pill-amber">
                    <AlertTriangle size={12} /> Action needed: +{formatINR(ord.adjustment.difference)}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Order Details + Scenario B Adjustment Choice */}
      <Modal
        open={Boolean(selected)}
        onClose={() => onSelectOrder(null)}
        title={selected ? `Order ${selected.orderNumber}` : 'Order Details'}
      >
        {selected && (
          <div className="stack-md">
            <div className="row-gap">
              <OrderStatusBadge status={selected.status} />
              <PaymentStatusBadge status={selected.paymentStatus} />
            </div>

            {/* Progress Stepper */}
            {selected.status !== 'Cancelled' && (
              <div>
                <div className="status-stepper">
                  {['Placed', 'Confirmed', 'Preparing', 'Packed', 'Out for Delivery', 'Delivered'].map(
                    (s, i, arr) => {
                      const idx = arr.indexOf(selected.status);
                      return <div key={s} className={`step-seg ${i <= idx ? 'done' : ''}`} />;
                    }
                  )}
                </div>
                <div className="muted" style={{ fontSize: '0.76rem' }}>
                  Delivery to: {selected.flatNumber}, {selected.society}
                  {selected.assignedRiderName ? ` · Rider: ${selected.assignedRiderName}` : ''}
                </div>
              </div>
            )}

            {/* Scenario B: Customer Action Required for Higher Final Bill */}
            {selected.adjustment.status === 'Pending Customer Approval' &&
              selected.adjustment.difference > 0 && (
                <div className="card" style={{ background: 'var(--amber-50)', borderColor: 'var(--amber-border)' }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 10 }}>
                    <AlertTriangle size={18} color="var(--amber-700)" style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <strong style={{ color: '#7c3a06' }}>
                        Additional Payment Requested: {formatINR(selected.adjustment.difference)}
                      </strong>
                      <p style={{ fontSize: '0.84rem', color: '#7c3a06', marginTop: 2 }}>
                        Actual packed weight bill is {formatINR(selected.actualFinalBill ?? 0)} vs
                        estimated {formatINR(selected.estimatedBill)}. Choose how you’d like to pay
                        ONLY this {formatINR(selected.adjustment.difference)} difference:
                      </p>
                    </div>
                  </div>
                  <div className="stack-sm">
                    <button
                      type="button"
                      className="btn btn-primary btn-block btn-sm"
                      disabled={Boolean(insufficientForDiff)}
                      onClick={() => payAdditionalViaWallet(selected.id)}
                    >
                      <Wallet size={15} /> Pay {formatINR(selected.adjustment.difference)} from Wallet
                      (Bal: {formatINR(currentUser?.walletBalance ?? 0)})
                    </button>
                    {insufficientForDiff && (
                      <button
                        type="button"
                        className="btn btn-soft btn-block btn-sm"
                        onClick={() => {
                          onSelectOrder(null);
                          onGoWallet();
                        }}
                      >
                        Top up wallet first
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-secondary btn-block btn-sm"
                      onClick={() => selectCashForDifference(selected.id)}
                    >
                      <Banknote size={15} /> Pay {formatINR(selected.adjustment.difference)} Cash to Rider
                    </button>
                    <p className="muted" style={{ fontSize: '0.73rem' }}>
                      Cash is permitted ONLY for this additional final-bill difference.
                    </p>
                  </div>
                </div>
              )}

            {selected.adjustment.status === 'Cash Collection Pending' && (
              <div className="callout callout-warn">
                <Banknote size={18} />
                <div>
                  Please keep <strong>{formatINR(selected.adjustment.difference)} cash</strong>{' '}
                  ready for the rider ({selected.assignedRiderName || 'assigned shortly'}). Dues
                  clear once the rider confirms collection.
                </div>
              </div>
            )}

            {selected.adjustment.status === 'Refunded' && (
              <div className="callout callout-info">
                <CheckCircle2 size={18} />
                <div>
                  <strong>{formatINR(Math.abs(selected.adjustment.difference))}</strong> refunded
                  to your Green Basket wallet.
                </div>
              </div>
            )}

            {/* Itemised Breakdown with Original Order-Time Price Snapshot */}
            <div className="card card-tight" style={{ background: 'var(--bg-canvas)' }}>
              <h4 style={{ fontSize: '0.88rem', marginBottom: 8 }}>Ordered Items (Order-Time Rates)</h4>
              {selected.items.map((it) => (
                <div
                  key={it.productId}
                  className="row-between"
                  style={{
                    padding: '7px 0',
                    borderBottom: '1px solid var(--border-subtle)',
                    fontSize: '0.86rem',
                  }}
                >
                  <div>
                    <strong>{it.name}</strong>{' '}
                    <span className="muted" style={{ fontSize: '0.76rem' }}>
                      ({it.hindiName})
                    </span>
                    <div className="muted" style={{ fontSize: '0.75rem' }}>
                      Ordered: {formatWeight(it.orderedWeightGrams)} @ {formatINR(it.unitPricePerKg)}/kg
                      {it.actualWeightGrams !== undefined &&
                        it.actualWeightGrams !== it.orderedWeightGrams && (
                          <strong style={{ color: 'var(--green-800)' }}>
                            {' '}
                            → Packed: {formatWeight(it.actualWeightGrams)}
                          </strong>
                        )}
                    </div>
                  </div>
                  <div className="tabular" style={{ fontWeight: 700 }}>
                    {formatINR(it.actualLineTotal ?? it.estimatedLineTotal)}
                  </div>
                </div>
              ))}
            </div>

            {/* Bill Comparison */}
            <div className="stack-sm" style={{ fontSize: '0.9rem' }}>
              <div className="row-between">
                <span className="secondary">Estimated Bill (Prepaid via Wallet)</span>
                <span className="tabular">{formatINR(selected.estimatedBill)}</span>
              </div>
              {selected.actualFinalBill !== null && (
                <>
                  <div className="row-between">
                    <span className="secondary">Actual Final Bill (Packed Weight)</span>
                    <strong className="tabular">{formatINR(selected.actualFinalBill)}</strong>
                  </div>
                  <div className="row-between">
                    <span className="secondary">Difference</span>
                    <strong
                      className="tabular"
                      style={{
                        color:
                          selected.adjustment.difference < 0
                            ? 'var(--green-700)'
                            : selected.adjustment.difference > 0
                              ? 'var(--amber-700)'
                              : 'var(--ink-primary)',
                      }}
                    >
                      {selected.adjustment.difference > 0 ? '+' : ''}
                      {formatINR(selected.adjustment.difference)}
                    </strong>
                  </div>
                  <div className="row-between">
                    <span className="secondary">Adjustment Status</span>
                    <AdjustmentStatusBadge status={selected.adjustment.status} />
                  </div>
                </>
              )}
            </div>

            {selected.cancelReason && (
              <div className="callout callout-error">
                Cancelled: {selected.cancelReason}. Full estimated bill refunded to wallet.
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
