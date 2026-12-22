import React, { useMemo, useState } from 'react';
import { ArrowLeft, Info, Plus } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { computeBusinessReport } from '../../store/engine';
import type { AppExpense } from '../../types';
import { formatINR, formatKg, todayISO } from '../../utils/format';

export const AdminReports: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { state, logExpense } = useApp();
  const [range, setRange] = useState<number | 'all'>(30);
  const [expTitle, setExpTitle] = useState('');
  const [expAmt, setExpAmt] = useState('');
  const [expCat, setExpCat] = useState<AppExpense['category']>('Transport');

  const rep = useMemo(() => computeBusinessReport(state, range), [state, range]);
  const maxBar = Math.max(rep.revenue, rep.purchaseCost, rep.walletTopUps, 1);

  return (
    <div className="stack-lg animate-in">
      <div className="page-header">
        <div className="row-gap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            <ArrowLeft size={15} /> More
          </button>
          <div>
            <h1 className="page-title">Business Reports</h1>
            <p className="muted" style={{ fontSize: '0.82rem' }}>
              Accurate margins computed strictly from recorded transactions
            </p>
          </div>
        </div>
        <div className="chip-row">
          {[
            { v: 1, l: 'Daily' },
            { v: 7, l: 'Weekly' },
            { v: 30, l: 'Monthly' },
            { v: 'all', l: 'All Time' },
          ].map((r) => (
            <button
              key={String(r.v)}
              type="button"
              className={`chip ${range === r.v ? 'active' : ''}`}
              onClick={() => setRange(r.v as number | 'all')}
            >
              {r.l}
            </button>
          ))}
        </div>
      </div>

      <div className="callout callout-info">
        <Info size={18} />
        <div>
          <strong>Accounting Rule:</strong> Customer wallet top-ups ({formatINR(rep.walletTopUps)})
          are customer liabilities, <strong>never</strong> counted as business revenue.
        </div>
      </div>

      {/* Performance KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Revenue (Orders Only)</span>
          <strong className="kpi-value tabular">{formatINR(rep.revenue)}</strong>
          <span className="kpi-sub">Avg order value: {formatINR(rep.avgOrderValue)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Mandi Purchase Cost</span>
          <strong className="kpi-value tabular">{formatINR(rep.purchaseCost)}</strong>
          <span className="kpi-sub">Wastage: {formatKg(rep.wastageKg)} ({formatINR(rep.wastageValue)})</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Gross Profit</span>
          <strong className="kpi-value tabular" style={{ color: rep.grossProfit >= 0 ? 'var(--green-700)' : 'var(--red-700)' }}>
            {formatINR(rep.grossProfit)}
          </strong>
          <span className="kpi-sub">Operating expenses: {formatINR(rep.operatingExpenses)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Net Profit</span>
          <strong className="kpi-value tabular" style={{ color: rep.netProfit >= 0 ? 'var(--green-700)' : 'var(--red-700)' }}>
            {formatINR(rep.netProfit)}
          </strong>
          <span className="kpi-sub">After transport, bags & wages</span>
        </div>
      </div>

      {/* Visual Breakdown Bars */}
      <section className="card stack-sm">
        <h2 className="card-title">Cashflow vs Revenue Breakdown</h2>
        <div className="bar-row">
          <span style={{ width: 130, fontWeight: 600 }}>Order Revenue</span>
          <div className="bar-track"><div className="bar-fill" style={{ width: `${(rep.revenue / maxBar) * 100}%` }} /></div>
          <strong className="tabular" style={{ width: 84, textAlign: 'right' }}>{formatINR(rep.revenue)}</strong>
        </div>
        <div className="bar-row">
          <span style={{ width: 130, fontWeight: 600 }}>Mandi Purchases</span>
          <div className="bar-track"><div className="bar-fill" style={{ width: `${(rep.purchaseCost / maxBar) * 100}%`, background: 'var(--amber-600)' }} /></div>
          <strong className="tabular" style={{ width: 84, textAlign: 'right' }}>{formatINR(rep.purchaseCost)}</strong>
        </div>
        <div className="bar-row">
          <span style={{ width: 130, fontWeight: 600 }}>Wallet Top-Ups*</span>
          <div className="bar-track"><div className="bar-fill" style={{ width: `${(rep.walletTopUps / maxBar) * 100}%`, background: '#4b7bec' }} /></div>
          <strong className="tabular" style={{ width: 84, textAlign: 'right' }}>{formatINR(rep.walletTopUps)}</strong>
        </div>
      </section>

      <div className="form-grid-2" style={{ alignItems: 'start' }}>
        <section className="card stack-sm">
          <h2 className="card-title">Order & Wallet Metrics</h2>
          <div className="row-between" style={{ fontSize: '0.9rem' }}><span>Total Orders</span><strong className="tabular">{rep.totalOrders}</strong></div>
          <div className="row-between" style={{ fontSize: '0.9rem' }}><span>Completed Orders</span><strong className="tabular">{rep.completedOrdersCount}</strong></div>
          <div className="row-between" style={{ fontSize: '0.9rem' }}><span>Cancelled Orders</span><strong className="tabular">{rep.cancelledOrdersCount}</strong></div>
          <div className="divider" />
          <div className="row-between" style={{ fontSize: '0.9rem' }}><span>Wallet Debits</span><strong className="tabular">{formatINR(rep.walletDebits)}</strong></div>
          <div className="row-between" style={{ fontSize: '0.9rem' }}><span>Wallet Refunds</span><strong className="tabular">{formatINR(rep.walletRefunds)}</strong></div>
          <div className="row-between" style={{ fontSize: '0.9rem' }}><span>Outstanding Cash Dues</span><strong className="tabular">{formatINR(rep.outstandingCashDues)}</strong></div>
          <div className="row-between" style={{ fontSize: '0.9rem' }}><span>Pending Wallet Approvals</span><strong className="tabular">{formatINR(rep.outstandingWalletApprovals)}</strong></div>
        </section>

        <section className="card stack-sm">
          <h2 className="card-title">Operating Expenses</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (logExpense({ title: expTitle, category: expCat, amount: Number(expAmt), date: todayISO() })) {
                setExpTitle('');
                setExpAmt('');
              }
            }}
            className="stack-sm"
          >
            <input className="input input-sm" placeholder="e.g., Tempo diesel / packaging bags" value={expTitle} onChange={(e) => setExpTitle(e.target.value)} required />
            <div style={{ display: 'flex', gap: 8 }}>
              <select className="select input-sm" value={expCat} onChange={(e) => setExpCat(e.target.value as AppExpense['category'])}>
                <option value="Transport">Transport</option>
                <option value="Packaging">Packaging</option>
                <option value="Staff">Staff</option>
                <option value="Misc">Misc</option>
              </select>
              <input className="input input-sm tabular" type="number" min={1} placeholder="₹ Amount" value={expAmt} onChange={(e) => setExpAmt(e.target.value)} required />
              <button type="submit" className="btn btn-primary btn-sm"><Plus size={14} /></button>
            </div>
          </form>
          <div className="stack-sm" style={{ marginTop: 6 }}>
            {state.expenses.slice(0, 5).map((ex) => (
              <div key={ex.id} className="row-between" style={{ fontSize: '0.84rem', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 6 }}>
                <span>{ex.title} <span className="muted">({ex.category})</span></span>
                <strong className="tabular">{formatINR(ex.amount)}</strong>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
