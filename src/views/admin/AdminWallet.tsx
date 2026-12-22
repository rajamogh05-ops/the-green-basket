import React, { useState } from 'react';
import { Check, Eye, ShieldAlert, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import type { TopUpRequest } from '../../types';
import { formatDateTime, formatINR } from '../../utils/format';
import { hasPermission } from '../../utils/rbac';
import { TopUpStatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';

export const AdminWallet: React.FC = () => {
  const { state, currentUser, approveTopUp, rejectTopUp } = useApp();
  const [tab, setTab] = useState<'pending' | 'approved' | 'rejected' | 'balances' | 'ledger'>('pending');
  const [reviewing, setReviewing] = useState<TopUpRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [bankConfirmed, setBankConfirmed] = useState(false);

  const canApprove = hasPermission(currentUser, 'approve_topups');
  const pending = state.topUps.filter((t) => t.status === 'Pending');
  const approved = state.topUps.filter((t) => t.status === 'Approved');
  const rejected = state.topUps.filter((t) => t.status === 'Rejected');
  const customers = state.users.filter((u) => u.role === 'customer');

  const openReview = (t: TopUpRequest) => {
    setReviewing(t);
    setRejectReason('');
    setBankConfirmed(false);
  };

  return (
    <div className="stack-md animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Wallet & Manual UPI Verification</h1>
          <p className="muted" style={{ fontSize: '0.84rem' }}>
            Verify every UTR directly in your bank/UPI app before approving
          </p>
        </div>
      </div>

      <div className="callout callout-warn">
        <ShieldAlert size={18} />
        <div>
          <strong>Independent verification required:</strong> A screenshot or UTR number alone is
          never proof of payment. Check actual credit in your bank account before clicking Approve.
        </div>
      </div>

      <div className="chip-row">
        <button type="button" className={`chip ${tab === 'pending' ? 'active' : ''}`} onClick={() => setTab('pending')}>
          Pending ({pending.length})
        </button>
        <button type="button" className={`chip ${tab === 'approved' ? 'active' : ''}`} onClick={() => setTab('approved')}>
          Approved ({approved.length})
        </button>
        <button type="button" className={`chip ${tab === 'rejected' ? 'active' : ''}`} onClick={() => setTab('rejected')}>
          Rejected ({rejected.length})
        </button>
        <button type="button" className={`chip ${tab === 'balances' ? 'active' : ''}`} onClick={() => setTab('balances')}>
          Customer Balances
        </button>
        <button type="button" className={`chip ${tab === 'ledger' ? 'active' : ''}`} onClick={() => setTab('ledger')}>
          Ledger ({state.walletTransactions.length})
        </button>
      </div>

      {(tab === 'pending' || tab === 'approved' || tab === 'rejected') && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Amount</th>
                <th>UTR / Ref</th>
                <th>Submitted</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {(tab === 'pending' ? pending : tab === 'approved' ? approved : rejected).map((t) => (
                <tr key={t.id}>
                  <td>
                    <strong>{t.userName}</strong>
                    <div className="muted" style={{ fontSize: '0.75rem' }}>{t.userPhone}</div>
                  </td>
                  <td className="tabular" style={{ fontWeight: 700 }}>{formatINR(t.amount)}</td>
                  <td>
                    <code style={{ fontSize: '0.82rem' }}>{t.utr}</code>
                  </td>
                  <td className="muted" style={{ fontSize: '0.78rem' }}>{formatDateTime(t.createdAt)}</td>
                  <td><TopUpStatusBadge status={t.status} /></td>
                  <td>
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => openReview(t)}>
                      <Eye size={14} /> {t.status === 'Pending' && canApprove ? 'Verify' : 'View'}
                    </button>
                  </td>
                </tr>
              ))}
              {(tab === 'pending' ? pending : tab === 'approved' ? approved : rejected).length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--ink-muted)' }}>
                    No {tab} top-up requests.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'balances' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Society / Flat</th>
                <th>Phone</th>
                <th>Wallet Balance</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.name}</strong></td>
                  <td>{c.flatNumber} · {c.society}</td>
                  <td>{c.phone}</td>
                  <td className="tabular" style={{ fontWeight: 700, color: 'var(--green-800)' }}>
                    {formatINR(c.walletBalance, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'ledger' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Customer</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Balance After</th>
                <th>By</th>
              </tr>
            </thead>
            <tbody>
              {state.walletTransactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="muted" style={{ fontSize: '0.76rem' }}>{formatDateTime(tx.createdAt)}</td>
                  <td><strong>{tx.userName}</strong></td>
                  <td>{tx.description}</td>
                  <td
                    className="tabular"
                    style={{ fontWeight: 700, color: tx.direction === 'credit' ? 'var(--green-700)' : 'var(--ink-primary)' }}
                  >
                    {tx.direction === 'credit' ? '+' : '−'}{formatINR(tx.amount)}
                  </td>
                  <td className="tabular">{formatINR(tx.balanceAfter, true)}</td>
                  <td className="muted" style={{ fontSize: '0.78rem' }}>{tx.performedByName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Verify Top-Up Modal */}
      <Modal
        open={Boolean(reviewing)}
        onClose={() => setReviewing(null)}
        title={reviewing ? `Verify UPI Top-Up — ${formatINR(reviewing.amount)}` : 'Verify Top-Up'}
      >
        {reviewing && (
          <div className="stack-md">
            <div className="card card-tight" style={{ background: 'var(--bg-canvas)' }}>
              <div className="stack-sm" style={{ fontSize: '0.9rem' }}>
                <div className="row-between"><span>Customer</span><strong>{reviewing.userName}</strong></div>
                <div className="row-between"><span>Phone</span><span>{reviewing.userPhone}</span></div>
                <div className="row-between"><span>Amount</span><strong className="tabular">{formatINR(reviewing.amount)}</strong></div>
                <div className="row-between"><span>UTR / Ref</span><code>{reviewing.utr}</code></div>
                <div className="row-between"><span>Status</span><TopUpStatusBadge status={reviewing.status} /></div>
              </div>
            </div>

            {reviewing.screenshotUrl ? (
              <div>
                <div className="muted" style={{ fontSize: '0.78rem', marginBottom: 6 }}>
                  Uploaded Screenshot (reference only — verify in bank app):
                </div>
                <img
                  src={reviewing.screenshotUrl}
                  alt="Customer payment screenshot"
                  style={{ maxHeight: 260, borderRadius: 10, border: '1px solid var(--border-subtle)', margin: '0 auto' }}
                />
              </div>
            ) : (
              <p className="muted" style={{ fontSize: '0.84rem' }}>No screenshot attached.</p>
            )}

            {reviewing.status === 'Pending' && canApprove && (
              <>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    padding: 10,
                    borderRadius: 8,
                    background: 'var(--green-50)',
                    border: '1px solid var(--green-100)',
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={bankConfirmed}
                    onChange={(e) => setBankConfirmed(e.target.checked)}
                    style={{ marginTop: 3 }}
                  />
                  <span>
                    I independently confirmed actual credit of{' '}
                    <strong>{formatINR(reviewing.amount)}</strong> (UTR {reviewing.utr}) in the
                    Green Basket bank/UPI app.
                  </span>
                </label>

                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  disabled={!bankConfirmed}
                  onClick={() => {
                    if (approveTopUp(reviewing.id)) setReviewing(null);
                  }}
                >
                  <Check size={16} /> Approve & Credit Wallet Once
                </button>

                <div className="divider" />
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor="rej-reason">Or Reject with Reason</label>
                  <input
                    id="rej-reason"
                    className="input input-sm"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="e.g., UTR not found in bank statement"
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-danger-outline btn-block btn-sm"
                  onClick={() => {
                    if (rejectTopUp(reviewing.id, rejectReason)) setReviewing(null);
                  }}
                >
                  <X size={15} /> Reject Top-Up Request
                </button>
              </>
            )}

            {reviewing.rejectionReason && (
              <div className="callout callout-error">Rejection reason: {reviewing.rejectionReason}</div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
