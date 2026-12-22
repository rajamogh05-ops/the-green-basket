import React, { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, RotateCcw, Scale, Search, UserCheck } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import type { Order, OrderStatus } from '../../types';
import { calcLinePrice, formatDateTime, formatINR, formatWeight, roundMoney } from '../../utils/format';
import { hasPermission } from '../../utils/rbac';
import {
  AdjustmentStatusBadge,
  OrderStatusBadge,
  PaymentStatusBadge,
} from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';

const STATUS_FLOW: OrderStatus[] = [
  'Placed',
  'Confirmed',
  'Preparing',
  'Packed',
  'Out for Delivery',
  'Delivered',
];

interface Props {
  selectedOrderId: string | null;
  onSelectOrder: (id: string | null) => void;
}

export const AdminOrders: React.FC<Props> = ({ selectedOrderId, onSelectOrder }) => {
  const {
    state,
    currentUser,
    setOrderStatus,
    assignRider,
    saveFinalBill,
    refundFinalBillDifference,
    confirmCashCollected,
  } = useApp();

  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [weightDraft, setWeightDraft] = useState<Record<string, string>>({});
  const [cancelReason, setCancelReason] = useState('');
  const [confirmRefundOpen, setConfirmRefundOpen] = useState(false);

  const riders = useMemo(
    () => state.users.filter((u) => u.role === 'delivery_staff' && u.isActive),
    [state.users]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.orders.filter((o) => {
      if (filterStatus !== 'all' && o.status !== filterStatus) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.flatNumber.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q)
      );
    });
  }, [state.orders, filterStatus, search]);

  const selected: Order | undefined = state.orders.find((o) => o.id === selectedOrderId);

  const openOrder = (ord: Order) => {
    const draft: Record<string, string> = {};
    for (const it of ord.items) {
      draft[it.productId] = String(it.actualWeightGrams ?? it.orderedWeightGrams);
    }
    setWeightDraft(draft);
    setCancelReason('');
    onSelectOrder(ord.id);
  };

  // Live preview of final bill inside modal
  const previewActualBill = selected
    ? roundMoney(
        selected.items.reduce((sum, it) => {
          const g = Math.max(0, parseInt(weightDraft[it.productId] ?? String(it.actualWeightGrams ?? it.orderedWeightGrams), 10) || 0);
          return sum + calcLinePrice(it.unitPricePerKg, g);
        }, 0)
      )
    : 0;
  const previewDiff = selected ? roundMoney(previewActualBill - selected.estimatedBill) : 0;

  const canManageOrders = hasPermission(currentUser, 'manage_orders');
  const canFinalBill = hasPermission(currentUser, 'manage_final_bill');
  const canRefund = hasPermission(currentUser, 'issue_refunds');
  const canCash = hasPermission(currentUser, 'collect_cash_dues');

  const isAdjustmentLocked =
    selected &&
    ['Refunded', 'Wallet Payment Approved', 'Cash Collected', 'Completed'].includes(
      selected.adjustment.status
    );

  return (
    <div className="stack-md animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Orders & Final Bills</h1>
          <p className="muted" style={{ fontSize: '0.84rem' }}>
            Confirm orders, track packing/delivery, and adjust actual packed weights
          </p>
        </div>
      </div>

      <div className="search-box">
        <Search size={18} className="search-icon" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order #, customer, flat, or phone…"
        />
      </div>

      <div className="chip-row">
        {['all', 'Placed', 'Confirmed', 'Preparing', 'Packed', 'Out for Delivery', 'Delivered', 'Cancelled'].map(
          (st) => (
            <button
              key={st}
              type="button"
              className={`chip ${filterStatus === st ? 'active' : ''}`}
              onClick={() => setFilterStatus(st)}
            >
              {st === 'all' ? `All (${state.orders.length})` : st}
            </button>
          )
        )}
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Order Status</th>
              <th>Payment Status</th>
              <th>Est. Bill</th>
              <th>Final Bill</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((ord) => (
              <tr key={ord.id}>
                <td>
                  <strong>{ord.orderNumber}</strong>
                  <div className="muted" style={{ fontSize: '0.72rem' }}>
                    {formatDateTime(ord.createdAt)}
                  </div>
                </td>
                <td>
                  <div style={{ fontWeight: 600 }}>{ord.customerName}</div>
                  <div className="muted" style={{ fontSize: '0.75rem' }}>
                    {ord.flatNumber} · {ord.customerPhone}
                  </div>
                </td>
                <td>
                  <OrderStatusBadge status={ord.status} />
                </td>
                <td>
                  <PaymentStatusBadge status={ord.paymentStatus} />
                </td>
                <td className="tabular">{formatINR(ord.estimatedBill)}</td>
                <td className="tabular">
                  {ord.actualFinalBill !== null ? (
                    <strong>{formatINR(ord.actualFinalBill)}</strong>
                  ) : (
                    <span className="muted">Pending</span>
                  )}
                </td>
                <td>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => openOrder(ord)}
                  >
                    Manage
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Order Detail & Actual Final Bill Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => onSelectOrder(null)}
        title={selected ? `Order Details — ${selected.orderNumber}` : 'Order Details'}
        wide
      >
        {selected && (
          <div className="stack-lg">
            {/* Header Summary */}
            <div className="row-between" style={{ flexWrap: 'wrap' }}>
              <div>
                <strong style={{ fontSize: '1rem' }}>
                  {selected.customerName} ({selected.flatNumber})
                </strong>
                <div className="muted" style={{ fontSize: '0.82rem' }}>
                  {selected.customerPhone} · {selected.deliveryAddress}
                </div>
                {selected.deliveryInstructions && (
                  <div className="secondary" style={{ fontSize: '0.8rem', marginTop: 2 }}>
                    Note: {selected.deliveryInstructions}
                  </div>
                )}
              </div>
              <div className="row-gap">
                <OrderStatusBadge status={selected.status} />
                <PaymentStatusBadge status={selected.paymentStatus} />
              </div>
            </div>

            {/* Status Controls & Rider Assignment */}
            {canManageOrders && selected.status !== 'Cancelled' && (
              <div className="card card-tight" style={{ background: 'var(--bg-canvas)' }}>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="ord-status-sel">Update Order Status</label>
                    <select
                      id="ord-status-sel"
                      className="select input-sm"
                      value={selected.status}
                      onChange={(e) => setOrderStatus(selected.id, e.target.value as OrderStatus)}
                    >
                      {STATUS_FLOW.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="ord-rider-sel">Assign Delivery Staff (Rider)</label>
                    <select
                      id="ord-rider-sel"
                      className="select input-sm"
                      value={selected.assignedRiderId || ''}
                      onChange={(e) => {
                        if (e.target.value) assignRider(selected.id, e.target.value);
                      }}
                    >
                      <option value="">Unassigned</option>
                      {riders.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.phone})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* ACTUAL FINAL BILL & AUTOMATIC ADJUSTMENT */}
            <section className="card">
              <div className="card-header">
                <h4 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Scale size={17} color="var(--green-700)" /> Actual Final Bill & Adjustment
                </h4>
                <AdjustmentStatusBadge status={selected.adjustment.status} />
              </div>

              <div className="table-wrap" style={{ marginBottom: 12 }}>
                <table className="data-table" style={{ minWidth: 500 }}>
                  <thead>
                    <tr>
                      <th>Vegetable</th>
                      <th>Rate (Locked)</th>
                      <th>Ordered</th>
                      <th>Actual Packed (g)</th>
                      <th>Line Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.items.map((it) => {
                      const draftVal =
                        weightDraft[it.productId] ??
                        String(it.actualWeightGrams ?? it.orderedWeightGrams);
                      const grams = Math.max(0, parseInt(draftVal, 10) || 0);
                      return (
                        <tr key={it.productId}>
                          <td>
                            <strong>{it.name}</strong>
                            <div className="muted" style={{ fontSize: '0.72rem' }}>
                              {it.hindiName}
                            </div>
                          </td>
                          <td className="tabular">{formatINR(it.unitPricePerKg)}/kg</td>
                          <td className="tabular">{formatWeight(it.orderedWeightGrams)}</td>
                          <td>
                            <input
                              type="number"
                              min={0}
                              step={50}
                              className="input input-sm tabular"
                              style={{ width: 96 }}
                              value={draftVal}
                              disabled={!canFinalBill || Boolean(isAdjustmentLocked) || selected.status === 'Cancelled'}
                              onChange={(e) =>
                                setWeightDraft((prev) => ({
                                  ...prev,
                                  [it.productId]: e.target.value,
                                }))
                              }
                            />
                          </td>
                          <td className="tabular" style={{ fontWeight: 700 }}>
                            {formatINR(calcLinePrice(it.unitPricePerKg, grams))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="form-grid-2" style={{ alignItems: 'center', marginBottom: 12 }}>
                <div className="stack-sm" style={{ fontSize: '0.9rem' }}>
                  <div className="row-between">
                    <span className="secondary">Estimated Bill (Prepaid):</span>
                    <span className="tabular">{formatINR(selected.estimatedBill)}</span>
                  </div>
                  <div className="row-between">
                    <span className="secondary">Actual Final Bill:</span>
                    <strong className="tabular">{formatINR(previewActualBill)}</strong>
                  </div>
                  <div className="row-between">
                    <span className="secondary">Difference (Actual − Est.):</span>
                    <strong
                      className="tabular"
                      style={{
                        color:
                          previewDiff < 0
                            ? 'var(--green-700)'
                            : previewDiff > 0
                              ? 'var(--amber-700)'
                              : 'var(--ink-primary)',
                      }}
                    >
                      {previewDiff > 0 ? '+' : ''}
                      {formatINR(previewDiff)}
                    </strong>
                  </div>
                </div>

                <div className="stack-sm">
                  {canFinalBill && !isAdjustmentLocked && selected.status !== 'Cancelled' && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm btn-block"
                      onClick={() => {
                        const parsed: Record<string, number> = {};
                        for (const it of selected.items) {
                          parsed[it.productId] = parseInt(
                            weightDraft[it.productId] ?? String(it.orderedWeightGrams),
                            10
                          );
                        }
                        saveFinalBill(selected.id, parsed);
                      }}
                    >
                      Save Actual Final Bill
                    </button>
                  )}

                  {/* Scenario A: Refund Difference */}
                  {selected.actualFinalBill !== null &&
                    selected.adjustment.difference < 0 &&
                    selected.adjustment.status !== 'Refunded' &&
                    canRefund && (
                      <button
                        type="button"
                        className="btn btn-soft btn-sm btn-block"
                        onClick={() => setConfirmRefundOpen(true)}
                      >
                        <RotateCcw size={15} /> Refund Difference ({formatINR(Math.abs(selected.adjustment.difference))})
                      </button>
                    )}

                  {/* Scenario B: Cash Collection Confirmation */}
                  {selected.adjustment.status === 'Cash Collection Pending' && canCash && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm btn-block"
                      onClick={() => confirmCashCollected(selected.id)}
                    >
                      <Banknote size={15} /> Confirm {formatINR(selected.adjustment.difference)} Cash Collected
                    </button>
                  )}

                  {selected.adjustment.status === 'Refunded' && (
                    <div className="callout callout-info" style={{ padding: '8px 10px', fontSize: '0.8rem' }}>
                      <CheckCircle2 size={15} />
                      <span>
                        Refunded {formatINR(Math.abs(selected.adjustment.difference))} by{' '}
                        {selected.adjustment.resolvedByName}. Duplicate refunds blocked.
                      </span>
                    </div>
                  )}

                  {selected.adjustment.status === 'Cash Collected' && (
                    <div className="callout callout-info" style={{ padding: '8px 10px', fontSize: '0.8rem' }}>
                      <UserCheck size={15} />
                      <span>
                        Cash collected by {selected.adjustment.cashCollectedByName} on{' '}
                        {formatDateTime(selected.adjustment.cashCollectedAt || '')}.
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Cancel Order with Reason & Atomic Refund */}
            {canManageOrders && selected.status !== 'Cancelled' && selected.status !== 'Delivered' && (
              <div className="card card-tight" style={{ borderColor: 'var(--red-border)', background: 'var(--red-50)' }}>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--red-700)', marginBottom: 6 }}>
                  Reject / Cancel Order (Auto-refunds prepaid {formatINR(selected.estimatedBill)} to wallet)
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    className="input input-sm"
                    style={{ flex: 1, minWidth: 200 }}
                    placeholder="Reason for cancellation (e.g., Out of stock)"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => setOrderStatus(selected.id, 'Cancelled', cancelReason || 'Cancelled by admin')}
                  >
                    Cancel & Refund
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Refund Confirmation Dialog */}
      <Modal
        open={confirmRefundOpen && Boolean(selected)}
        onClose={() => setConfirmRefundOpen(false)}
        title="Confirm Wallet Refund"
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmRefundOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                if (selected) {
                  refundFinalBillDifference(selected.id);
                  setConfirmRefundOpen(false);
                }
              }}
            >
              Confirm Refund
            </button>
          </>
        }
      >
        {selected && (
          <p style={{ fontSize: '0.92rem' }}>
            Credit{' '}
            <strong className="tabular">
              {formatINR(Math.abs(selected.adjustment.difference))}
            </strong>{' '}
            to <strong>{selected.customerName}</strong>’s Green Basket wallet for order{' '}
            <strong>{selected.orderNumber}</strong>? This action is atomic and cannot be refunded
            twice.
          </p>
        )}
      </Modal>
    </div>
  );
};
