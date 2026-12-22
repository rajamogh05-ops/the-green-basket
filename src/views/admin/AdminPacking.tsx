import React from 'react';
import { ArrowLeft, CheckSquare, Square, Truck } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { formatWeight } from '../../utils/format';
import { OrderStatusBadge } from '../../components/StatusBadge';

export const AdminPacking: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { state, setItemPacked, setOrderStatus, assignRider } = useApp();
  const riders = state.users.filter((u) => u.role === 'delivery_staff' && u.isActive);

  const packableOrders = state.orders.filter(
    (o) => o.status === 'Confirmed' || o.status === 'Preparing' || o.status === 'Packed'
  );

  return (
    <div className="stack-md animate-in">
      <div className="page-header">
        <div className="row-gap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            <ArrowLeft size={15} /> More
          </button>
          <div>
            <h1 className="page-title">Smart Packing & Delivery Lists</h1>
            <p className="muted" style={{ fontSize: '0.82rem' }}>
              Customer-wise sorting checklists from confirmed orders
            </p>
          </div>
        </div>
      </div>

      {packableOrders.length === 0 ? (
        <div className="card empty-state">
          <p>No confirmed orders ready for packing right now.</p>
        </div>
      ) : (
        <div className="stack-md">
          {packableOrders.map((ord) => {
            const packedCount = ord.items.filter((i) => i.packed).length;
            const allPacked = packedCount === ord.items.length;
            return (
              <section key={ord.id} className="card">
                <div className="card-header" style={{ flexWrap: 'wrap' }}>
                  <div>
                    <strong style={{ fontSize: '1rem' }}>
                      {ord.orderNumber} · {ord.customerName} ({ord.flatNumber})
                    </strong>
                    <div className="muted" style={{ fontSize: '0.78rem' }}>
                      {ord.deliveryAddress}
                    </div>
                  </div>
                  <div className="row-gap">
                    <span className="pill pill-neutral tabular">
                      {packedCount}/{ord.items.length} packed
                    </span>
                    <OrderStatusBadge status={ord.status} />
                  </div>
                </div>

                <div className="stack-sm" style={{ marginBottom: 12 }}>
                  {ord.items.map((it) => (
                    <button
                      key={it.productId}
                      type="button"
                      onClick={() => setItemPacked(ord.id, it.productId, !it.packed)}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '9px 10px',
                        borderRadius: 8,
                        border: '1px solid var(--border-subtle)',
                        background: it.packed ? 'var(--green-50)' : 'var(--bg-canvas)',
                        textAlign: 'left',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {it.packed ? (
                          <CheckSquare size={18} color="var(--green-700)" />
                        ) : (
                          <Square size={18} color="var(--ink-muted)" />
                        )}
                        <span style={{ fontWeight: 600, textDecoration: it.packed ? 'line-through' : 'none' }}>
                          {it.name}{' '}
                          <span className="muted" style={{ fontWeight: 400 }}>({it.hindiName})</span>
                        </span>
                      </div>
                      <strong className="tabular">{formatWeight(it.actualWeightGrams ?? it.orderedWeightGrams)}</strong>
                    </button>
                  ))}
                </div>

                <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Truck size={16} color="var(--ink-muted)" />
                    <select
                      className="select input-sm"
                      style={{ width: 200 }}
                      value={ord.assignedRiderId || ''}
                      onChange={(e) => {
                        if (e.target.value) assignRider(ord.id, e.target.value);
                      }}
                    >
                      <option value="">Assign rider…</option>
                      {riders.map((r) => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="row-gap">
                    {ord.status !== 'Packed' && (
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        disabled={!allPacked}
                        onClick={() => setOrderStatus(ord.id, 'Packed')}
                      >
                        Mark Packed
                      </button>
                    )}
                    {ord.status === 'Packed' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => setOrderStatus(ord.id, 'Out for Delivery')}
                      >
                        Dispatch Order
                      </button>
                    )}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
