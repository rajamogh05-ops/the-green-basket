import React, { useMemo, useState } from 'react';
import { Copy, Plus, ShieldAlert, ArrowDownLeft, ArrowUpRight, Upload } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { buildUpiUri, formatDateTime, formatINR } from '../../utils/format';
import { QrCodeDisplay } from '../../components/QrCodeDisplay';
import { Modal } from '../../components/Modal';
import { TopUpStatusBadge } from '../../components/StatusBadge';

export const CustomerWallet: React.FC = () => {
  const { state, currentUser, requestTopUp, notify } = useApp();
  const [tab, setTab] = useState<'ledger' | 'pending' | 'approved' | 'rejected'>('ledger');
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [amount, setAmount] = useState('500');
  const [utr, setUtr] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState<string | undefined>(undefined);

  const myTopUps = useMemo(
    () => state.topUps.filter((t) => t.userId === currentUser?.id),
    [state.topUps, currentUser?.id]
  );
  const pendingTopUps = myTopUps.filter((t) => t.status === 'Pending');
  const approvedTopUps = myTopUps.filter((t) => t.status === 'Approved');
  const rejectedTopUps = myTopUps.filter((t) => t.status === 'Rejected');

  const myLedger = useMemo(
    () => state.walletTransactions.filter((t) => t.userId === currentUser?.id),
    [state.walletTransactions, currentUser?.id]
  );

  const numAmt = Number(amount) || state.settings.minTopUpAmount;
  const upiUri = buildUpiUri(
    state.settings.upiId,
    state.settings.upiPayeeName,
    numAmt,
    `GreenBasket Wallet ${currentUser?.flatNumber || ''}`
  );

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(state.settings.upiId);
      notify('UPI ID copied to clipboard.', 'success');
    } catch {
      notify(`UPI ID: ${state.settings.upiId}`, 'info');
    }
  };

  const handleScreenshot = (file?: File) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      notify('Please upload a screenshot smaller than 2 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setScreenshotUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = requestTopUp(Number(amount), utr, screenshotUrl);
    if (ok) {
      setUtr('');
      setScreenshotUrl(undefined);
      setTopUpOpen(false);
      setTab('pending');
    }
  };

  return (
    <div className="stack-md animate-in">
      <section className="wallet-balance-card">
        <div>
          <div className="label">Green Basket Prepaid Wallet</div>
          <div className="amount tabular">{formatINR(currentUser?.walletBalance ?? 0, true)}</div>
          <div style={{ fontSize: '0.78rem', opacity: 0.85, marginTop: 4 }}>
            {pendingTopUps.length > 0
              ? `${pendingTopUps.length} top-up request${pendingTopUps.length > 1 ? 's' : ''} awaiting verification`
              : 'Ready for instant vegetable checkout'}
          </div>
        </div>
        <button
          type="button"
          className="btn"
          style={{ background: '#fff', color: 'var(--green-800)' }}
          onClick={() => setTopUpOpen(true)}
        >
          <Plus size={18} /> Add Money (UPI)
        </button>
      </section>

      <div className="callout callout-info">
        <ShieldAlert size={18} />
        <div>
          <strong>Manual UPI Verification:</strong> Top-ups are credited once after our finance
          team confirms the actual payment in our bank/UPI app. Screenshots or UTRs alone are never
          auto-credited.
        </div>
      </div>

      <div className="chip-row" role="tablist" aria-label="Wallet sections">
        <button
          type="button"
          className={`chip ${tab === 'ledger' ? 'active' : ''}`}
          onClick={() => setTab('ledger')}
        >
          Completed Ledger ({myLedger.length})
        </button>
        <button
          type="button"
          className={`chip ${tab === 'pending' ? 'active' : ''}`}
          onClick={() => setTab('pending')}
        >
          Pending ({pendingTopUps.length})
        </button>
        <button
          type="button"
          className={`chip ${tab === 'approved' ? 'active' : ''}`}
          onClick={() => setTab('approved')}
        >
          Approved ({approvedTopUps.length})
        </button>
        <button
          type="button"
          className={`chip ${tab === 'rejected' ? 'active' : ''}`}
          onClick={() => setTab('rejected')}
        >
          Rejected ({rejectedTopUps.length})
        </button>
      </div>

      {tab === 'ledger' && (
        <section className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>
            Wallet Transaction History
          </h2>
          {myLedger.length === 0 ? (
            <div className="empty-state">
              <p>No completed wallet transactions yet.</p>
            </div>
          ) : (
            <div className="stack-sm">
              {myLedger.map((tx) => (
                <div
                  key={tx.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 0',
                    borderBottom: '1px solid var(--border-subtle)',
                  }}
                >
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      background: tx.direction === 'credit' ? 'var(--green-50)' : 'var(--bg-muted)',
                      color: tx.direction === 'credit' ? 'var(--green-700)' : 'var(--ink-secondary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {tx.direction === 'credit' ? (
                      <ArrowDownLeft size={18} />
                    ) : (
                      <ArrowUpRight size={18} />
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{tx.description}</div>
                    <div className="muted" style={{ fontSize: '0.74rem' }}>
                      {formatDateTime(tx.createdAt)} · Bal after {formatINR(tx.balanceAfter, true)}
                    </div>
                  </div>
                  <div
                    className="tabular"
                    style={{
                      fontWeight: 700,
                      fontSize: '0.94rem',
                      color: tx.direction === 'credit' ? 'var(--green-700)' : 'var(--ink-primary)',
                      flexShrink: 0,
                    }}
                  >
                    {tx.direction === 'credit' ? '+' : '−'}
                    {formatINR(tx.amount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab !== 'ledger' && (
        <section className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>
            {tab === 'pending'
              ? 'Pending Top-Up Requests (Separate from Wallet Balance)'
              : tab === 'approved'
                ? 'Approved Top-Ups'
                : 'Rejected Top-Ups'}
          </h2>
          {(() => {
            const list =
              tab === 'pending'
                ? pendingTopUps
                : tab === 'approved'
                  ? approvedTopUps
                  : rejectedTopUps;
            if (list.length === 0) {
              return <p className="muted" style={{ fontSize: '0.88rem' }}>No {tab} top-up requests.</p>;
            }
            return (
              <div className="stack-sm">
                {list.map((t) => (
                  <div
                    key={t.id}
                    className="card card-tight"
                    style={{ background: 'var(--bg-canvas)' }}
                  >
                    <div className="row-between">
                      <div>
                        <strong className="tabular" style={{ fontSize: '1rem' }}>
                          {formatINR(t.amount)}
                        </strong>
                        <div className="muted" style={{ fontSize: '0.76rem' }}>
                          UTR: {t.utr} · {formatDateTime(t.createdAt)}
                        </div>
                      </div>
                      <TopUpStatusBadge status={t.status} />
                    </div>
                    {t.rejectionReason && (
                      <div style={{ marginTop: 6, fontSize: '0.82rem', color: 'var(--red-700)' }}>
                        Reason: {t.rejectionReason}
                      </div>
                    )}
                    {t.verifiedByName && (
                      <div className="muted" style={{ marginTop: 4, fontSize: '0.74rem' }}>
                        Verified by {t.verifiedByName}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            );
          })()}
        </section>
      )}

      {/* Manual UPI Top-Up Modal */}
      <Modal
        open={topUpOpen}
        onClose={() => setTopUpOpen(false)}
        title="Add Money via Manual UPI"
      >
        <form onSubmit={handleSubmit} className="stack-md">
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="tu-amount">Amount to Add (INR ₹)</label>
            <input
              id="tu-amount"
              className="input tabular"
              type="number"
              min={state.settings.minTopUpAmount}
              max={state.settings.maxTopUpAmount}
              step={10}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
            <div className="row-gap" style={{ marginTop: 4 }}>
              {[250, 500, 1000, 2000].map((v) => (
                <button
                  key={v}
                  type="button"
                  className={`weight-pill ${Number(amount) === v ? 'active' : ''}`}
                  onClick={() => setAmount(String(v))}
                >
                  ₹{v}
                </button>
              ))}
            </div>
          </div>

          <div className="qr-box">
            <QrCodeDisplay value={upiUri} label={`Pay ${formatINR(numAmt)} via UPI`} />
            <div style={{ fontSize: '0.86rem' }}>
              Pay exactly <strong className="tabular">{formatINR(numAmt)}</strong> to:
            </div>
            <div className="row-gap" style={{ justifyContent: 'center' }}>
              <code
                style={{
                  background: '#fff',
                  border: '1px solid var(--border-strong)',
                  borderRadius: 6,
                  padding: '5px 10px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                }}
              >
                {state.settings.upiId}
              </code>
              <button type="button" className="btn btn-soft btn-sm" onClick={handleCopyUpi}>
                <Copy size={14} /> Copy
              </button>
            </div>
            <p className="muted" style={{ fontSize: '0.76rem' }}>
              1. Scan QR or pay using GPay / PhonePe / Paytm. · 2. Enter the 12-digit UTR below. ·
              3. Admin verifies in bank app & credits your wallet once.
            </p>
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="tu-utr">UTR / UPI Reference Number *</label>
            <input
              id="tu-utr"
              className="input"
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              placeholder="e.g., 435721093842"
              minLength={8}
              required
            />
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="tu-shot">Payment Screenshot (Optional)</label>
            <label
              htmlFor="tu-shot"
              className="btn btn-secondary btn-sm"
              style={{ width: 'fit-content', cursor: 'pointer' }}
            >
              <Upload size={15} /> {screenshotUrl ? 'Change Screenshot' : 'Attach Screenshot'}
            </label>
            <input
              id="tu-shot"
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => handleScreenshot(e.target.files?.[0])}
            />
            {screenshotUrl && (
              <img
                src={screenshotUrl}
                alt="Uploaded payment proof"
                style={{ maxHeight: 120, borderRadius: 8, marginTop: 6, border: '1px solid var(--border-subtle)' }}
              />
            )}
          </div>

          <div className="callout callout-warn">
            <ShieldAlert size={16} />
            <span>
              Submitting a UTR or screenshot creates a <strong>Pending</strong> request. Funds are
              added only after independent bank verification.
            </span>
          </div>

          <button type="submit" className="btn btn-primary btn-block">
            Submit {formatINR(numAmt)} Top-Up Request
          </button>
        </form>
      </Modal>
    </div>
  );
};
