import React from 'react';
import { ArrowLeft, Banknote, RotateCcw } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { formatDateTime, formatINR } from '../../utils/format';
import { hasPermission } from '../../utils/rbac';
import { AdjustmentStatusBadge } from '../../components/StatusBadge';

export const AdminDues: React.FC<{ onBack: () => void; onOpenOrder: (id: string) => void }> = ({
  onBack,
  onOpenOrder,
}) => {
  const { state, currentUser, refundFinalBillDifference, confirmCashCollected } = useApp();
  const canRefund = hasPermission(currentUser, 'issue_refunds');
  const canCash = hasPermission(currentUser, 'collect_cash_dues');

  const refundsDue = state.orders.filter(
    (o) => o.actualFinalBill !== null && o.adjustment.difference < 0 && o.adjustment.status !== 'Refunded'
  );
  const cashPending = state.orders.filter(
    (o) => o.adjustment.status === 'Cash Collection Pending'
  );
  const walletPending = state.orders.filter(
    (o) => o.adjustment.status === 'Pending Customer Approval'
  );
  const settledAdj = state.orders.filter((o) =>
    ['Refunded', 'Wallet Payment Approved', 'Cash Collected'].includes(o.adjustment.status)
  );

  return (
    <div className="stack-lg animate-in">
      <div className="page-header">
        <div className="row-gap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            <ArrowLeft size={15} /> More
          </button>
          <div>
            <h1 className="page-title">Refunds & Cash Dues</h1>
            <p className="muted" style={{ fontSize: '0.82rem' }}>
              Cash is allowed ONLY for additional final-bill differences — never full-order COD
            </p>
          </div>
        </div>
      </div>

      {/* Refunds Due (Scenario A) */}
      <section className="card">
        <h2 className="card-title" style={{ marginBottom: 10 }}>
          Refunds Pending ({refundsDue.length})
        </h2>
        {refundsDue.length === 0 ? (
          <p className="muted" style={{ fontSize: '0.86rem' }}>No pending final-bill refunds.</p>
        ) : (
          <div className="stack-sm">
            {refundsDue.map((o) => (
              <div key={o.id} className="card card-tight row-between" style={{ background: 'var(--green-50)', borderColor: 'var(--green-100)', flexWrap: 'wrap' }}>
                <div>
                  <strong>{o.orderNumber} · {o.customerName} ({o.flatNumber})</strong>
                  <div className="muted" style={{ fontSize: '0.78rem' }}>
                    Est. {formatINR(o.estimatedBill)} → Final {formatINR(o.actualFinalBill ?? 0)}
                  </div>
                </div>
                <div className="row-gap">
                  <strong className="tabular" style={{ color: 'var(--green-800)' }}>
                    Refund {formatINR(Math.abs(o.adjustment.difference))}
                  </strong>
                  {canRefund && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => refundFinalBillDifference(o.id)}>
                      <RotateCcw size={14} /> Refund Now
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Cash Dues Pending (Scenario B Option 2) */}
      <section className="card">
        <h2 className="card-title" style={{ marginBottom: 10 }}>
          Rider Cash Collections Pending ({cashPending.length})
        </h2>
        {cashPending.length === 0 ? (
          <p className="muted" style={{ fontSize: '0.86rem' }}>No pending additional cash collections.</p>
        ) : (
          <div className="stack-sm">
            {cashPending.map((o) => (
              <div key={o.id} className="card card-tight row-between" style={{ background: 'var(--amber-50)', borderColor: 'var(--amber-border)', flexWrap: 'wrap' }}>
                <div>
                  <strong>{o.orderNumber} · {o.customerName} ({o.flatNumber})</strong>
                  <div className="muted" style={{ fontSize: '0.78rem' }}>
                    Rider: {o.assignedRiderName || 'Unassigned'} · Est. {formatINR(o.estimatedBill)} → Final {formatINR(o.actualFinalBill ?? 0)}
                  </div>
                </div>
                <div className="row-gap">
                  <strong className="tabular" style={{ color: 'var(--amber-700)' }}>
                    Due {formatINR(o.adjustment.difference)}
                  </strong>
                  {canCash && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => confirmCashCollected(o.id)}>
                      <Banknote size={14} /> Confirm Collected
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Awaiting Customer Choice (Scenario B) */}
      <section className="card">
        <h2 className="card-title" style={{ marginBottom: 10 }}>
          Awaiting Customer Payment Choice ({walletPending.length})
        </h2>
        {walletPending.length === 0 ? (
          <p className="muted" style={{ fontSize: '0.86rem' }}>No orders awaiting customer approval.</p>
        ) : (
          <div className="stack-sm">
            {walletPending.map((o) => (
              <button
                key={o.id}
                type="button"
                className="card card-tight row-between"
                style={{ width: '100%', textAlign: 'left', background: 'var(--bg-canvas)' }}
                onClick={() => onOpenOrder(o.id)}
              >
                <div>
                  <strong>{o.orderNumber} · {o.customerName}</strong>
                  <div className="muted" style={{ fontSize: '0.76rem' }}>
                    Customer notified to pay +{formatINR(o.adjustment.difference)}
                  </div>
                </div>
                <AdjustmentStatusBadge status={o.adjustment.status} />
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Settled History */}
      <section className="card">
        <h2 className="card-title" style={{ marginBottom: 10 }}>
          Completed Adjustments ({settledAdj.length})
        </h2>
        <div className="stack-sm">
          {settledAdj.map((o) => (
            <div key={o.id} className="row-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border-subtle)', fontSize: '0.86rem', flexWrap: 'wrap' }}>
              <div>
                <strong>{o.orderNumber}</strong> · {o.customerName}
                <div className="muted" style={{ fontSize: '0.74rem' }}>
                  By {o.adjustment.resolvedByName || '—'} · {formatDateTime(o.adjustment.resolvedAt || '')}
                </div>
              </div>
              <div className="row-gap">
                <span className="tabular" style={{ fontWeight: 700 }}>
                  {o.adjustment.difference > 0 ? '+' : ''}{formatINR(o.adjustment.difference)}
                </span>
                <AdjustmentStatusBadge status={o.adjustment.status} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
