import React, { useMemo, useState } from 'react';
import { Search, UserCheck, UserX } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import type { UserProfile } from '../../types';
import { formatDateShort, formatINR } from '../../utils/format';
import { hasPermission } from '../../utils/rbac';
import { Modal } from '../../components/Modal';
import { OrderStatusBadge } from '../../components/StatusBadge';

export const AdminCustomers: React.FC = () => {
  const { state, currentUser, setUserActive } = useApp();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<UserProfile | null>(null);
  const canManage = hasPermission(currentUser, 'manage_customers');

  const customers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.users
      .filter((u) => u.role === 'customer')
      .filter((u) => {
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          u.phone.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.flatNumber.toLowerCase().includes(q) ||
          u.society.toLowerCase().includes(q)
        );
      });
  }, [state.users, search]);

  const selOrders = selected
    ? state.orders.filter((o) => o.customerId === selected.id)
    : [];
  const selTxs = selected
    ? state.walletTransactions.filter((t) => t.userId === selected.id)
    : [];

  return (
    <div className="stack-md animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Customers</h1>
          <p className="muted" style={{ fontSize: '0.84rem' }}>
            {customers.length} registered society members
          </p>
        </div>
      </div>

      <div className="search-box">
        <Search size={18} className="search-icon" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, phone, email, society, or flat…"
        />
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Society & Flat</th>
              <th>Orders</th>
              <th>Wallet Balance</th>
              <th>Status</th>
              <th>Profile</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => {
              const ordCount = state.orders.filter((o) => o.customerId === c.id).length;
              return (
                <tr key={c.id}>
                  <td>
                    <strong>{c.name}</strong>
                    <div className="muted" style={{ fontSize: '0.75rem' }}>
                      {c.phone} {c.email ? `· ${c.email}` : ''}
                    </div>
                  </td>
                  <td>
                    <div>{c.flatNumber}</div>
                    <div className="muted" style={{ fontSize: '0.74rem' }}>{c.society}</div>
                  </td>
                  <td className="tabular">{ordCount}</td>
                  <td className="tabular" style={{ fontWeight: 700, color: 'var(--green-800)' }}>
                    {formatINR(c.walletBalance, true)}
                  </td>
                  <td>
                    <span className={`pill ${c.isActive ? 'pill-green' : 'pill-red'}`}>
                      {c.isActive ? 'Active' : 'Blocked'}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => setSelected(c)}
                    >
                      View
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? selected.name : 'Customer Profile'}
        wide
      >
        {selected && (
          <div className="stack-md">
            <div className="row-between" style={{ flexWrap: 'wrap' }}>
              <div>
                <div>{selected.phone} · {selected.email || 'No email'}</div>
                <div className="muted" style={{ fontSize: '0.84rem' }}>{selected.address}</div>
                <div style={{ marginTop: 6 }}>
                  <span className="pill pill-green tabular">
                    Wallet: {formatINR(selected.walletBalance, true)}
                  </span>
                </div>
              </div>
              {canManage && (
                <button
                  type="button"
                  className={selected.isActive ? 'btn btn-danger-outline btn-sm' : 'btn btn-primary btn-sm'}
                  onClick={() => {
                    setUserActive(selected.id, !selected.isActive);
                    setSelected({ ...selected, isActive: !selected.isActive });
                  }}
                >
                  {selected.isActive ? <><UserX size={15} /> Deactivate</> : <><UserCheck size={15} /> Reactivate</>}
                </button>
              )}
            </div>

            <div>
              <h4 style={{ fontSize: '0.92rem', marginBottom: 8 }}>Order History ({selOrders.length})</h4>
              {selOrders.length === 0 ? (
                <p className="muted" style={{ fontSize: '0.84rem' }}>No orders yet.</p>
              ) : (
                <div className="stack-sm">
                  {selOrders.map((o) => (
                    <div key={o.id} className="card card-tight row-between" style={{ background: 'var(--bg-canvas)' }}>
                      <div>
                        <strong>{o.orderNumber}</strong>
                        <div className="muted" style={{ fontSize: '0.75rem' }}>{formatDateShort(o.createdAt)}</div>
                      </div>
                      <div className="row-gap">
                        <span className="tabular" style={{ fontWeight: 700 }}>
                          {formatINR(o.actualFinalBill ?? o.estimatedBill)}
                        </span>
                        <OrderStatusBadge status={o.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 style={{ fontSize: '0.92rem', marginBottom: 8 }}>Wallet Transactions ({selTxs.length})</h4>
              <div className="stack-sm">
                {selTxs.slice(0, 6).map((t) => (
                  <div key={t.id} className="row-between" style={{ fontSize: '0.84rem', padding: '6px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                    <span>{t.description}</span>
                    <strong className="tabular" style={{ color: t.direction === 'credit' ? 'var(--green-700)' : 'var(--ink-primary)' }}>
                      {t.direction === 'credit' ? '+' : '−'}{formatINR(t.amount)}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
