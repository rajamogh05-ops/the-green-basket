import React, { useMemo, useState } from 'react';
import { ArrowLeft, Copy, Printer } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { calculateMandiDemand } from '../../store/engine';
import type { OrderStatus } from '../../types';
import { formatINR, formatKg } from '../../utils/format';

export const AdminMandiCalculator: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { state, notify } = useApp();
  const [globalWastage, setGlobalWastage] = useState(state.settings.defaultWastagePercent);
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [includePlaced, setIncludePlaced] = useState(false);

  const includeStatuses: OrderStatus[] = includePlaced
    ? ['Placed', 'Confirmed']
    : ['Confirmed'];

  const calc = useMemo(
    () =>
      calculateMandiDemand(state, {
        includeStatuses,
        globalWastagePercent: globalWastage,
        wastageOverrides: overrides,
      }),
    [state, includePlaced, globalWastage, overrides]
  );

  const copyList = async () => {
    const lines = [
      `THE GREEN BASKET — MANDI PURCHASING LIST`,
      `Basis: ${includeStatuses.join(' + ')} orders (Cancelled excluded)`,
      `------------------------------------`,
      ...calc.rows.map(
        (r) =>
          `• ${r.productName} (${r.hindiName}): Buy ${formatKg(r.recommendedBuyKg)} [Demand ${formatKg(r.totalDemandKg)} + ${r.wastagePercent}% buffer] ~ ${formatINR(r.expectedPurchaseCost)}`
      ),
      `------------------------------------`,
      `Total Est. Purchase Cost: ${formatINR(calc.totals.expectedPurchaseCost)}`,
      `Expected Gross Profit: ${formatINR(calc.totals.expectedGrossProfit)}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      notify('Mandi purchasing list copied!', 'success');
    } catch {
      notify('Copy not supported on this browser; use Print.', 'info');
    }
  };

  return (
    <div className="stack-md animate-in">
      <div className="page-header">
        <div className="row-gap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            <ArrowLeft size={15} /> More
          </button>
          <div>
            <h1 className="page-title">Smart Mandi Calculator</h1>
            <p className="muted" style={{ fontSize: '0.82rem' }}>
              Aggregates confirmed customer demand (Cancelled & Rejected strictly excluded)
            </p>
          </div>
        </div>
        <div className="row-gap">
          <button type="button" className="btn btn-soft btn-sm" onClick={copyList}>
            <Copy size={14} /> Copy List
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
            <Printer size={14} /> Print
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="card">
        <div className="form-grid-2" style={{ alignItems: 'end' }}>
          <div className="field">
            <label htmlFor="mandi-buf">Default Wastage Buffer (%)</label>
            <input
              id="mandi-buf"
              type="number"
              min={0}
              max={40}
              step={1}
              className="input tabular"
              value={globalWastage}
              onChange={(e) => setGlobalWastage(Math.max(0, Math.min(40, Number(e.target.value) || 0)))}
            />
          </div>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              minHeight: 44,
              padding: '0 12px',
              borderRadius: 8,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-canvas)',
              fontSize: '0.88rem',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={includePlaced}
              onChange={(e) => setIncludePlaced(e.target.checked)}
            />
            Also preview unconfirmed “Placed” orders
          </label>
        </div>
      </div>

      {/* Totals */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Total Customer Demand</span>
          <strong className="kpi-value tabular">{formatKg(calc.totals.demandKg)}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Recommended Wholesale Buy</span>
          <strong className="kpi-value tabular" style={{ color: 'var(--green-800)' }}>
            {formatKg(calc.totals.recommendedBuyKg)}
          </strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Expected Purchase Cost</span>
          <strong className="kpi-value tabular">{formatINR(calc.totals.expectedPurchaseCost)}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Expected Profit</span>
          <strong
            className="kpi-value tabular"
            style={{ color: calc.totals.expectedGrossProfit >= 0 ? 'var(--green-700)' : 'var(--red-700)' }}
          >
            {formatINR(calc.totals.expectedGrossProfit)}
          </strong>
          <span className="kpi-sub">Est. Sales: {formatINR(calc.totals.expectedSalesValue)}</span>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Vegetable</th>
              <th>Demand</th>
              <th>Wastage %</th>
              <th>Recommended Buy</th>
              <th>Mandi Cost/kg</th>
              <th>Est. Cost</th>
              <th>Est. Sales</th>
              <th>Est. Profit</th>
            </tr>
          </thead>
          <tbody>
            {calc.rows.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: 28, color: 'var(--ink-muted)' }}>
                  No confirmed orders found yet. Confirm orders from the Orders tab first.
                </td>
              </tr>
            ) : (
              calc.rows.map((r) => (
                <tr key={r.productId}>
                  <td>
                    <strong>{r.productName}</strong>
                    <div className="muted" style={{ fontSize: '0.73rem' }}>
                      {r.hindiName} · {r.orderCount} order{r.orderCount > 1 ? 's' : ''}
                    </div>
                  </td>
                  <td className="tabular">{formatKg(r.totalDemandKg)}</td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      className="input input-sm tabular"
                      style={{ width: 68 }}
                      value={overrides[r.productId] ?? r.wastagePercent}
                      onChange={(e) =>
                        setOverrides((prev) => ({
                          ...prev,
                          [r.productId]: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                        }))
                      }
                    />
                  </td>
                  <td className="tabular" style={{ fontWeight: 700, color: 'var(--green-800)' }}>
                    {formatKg(r.recommendedBuyKg)}
                  </td>
                  <td className="tabular">{formatINR(r.latestPurchasePricePerKg)}</td>
                  <td className="tabular">{formatINR(r.expectedPurchaseCost)}</td>
                  <td className="tabular">{formatINR(r.expectedSalesValue)}</td>
                  <td
                    className="tabular"
                    style={{ fontWeight: 700, color: r.expectedGrossProfit >= 0 ? 'var(--green-700)' : 'var(--red-700)' }}
                  >
                    {formatINR(r.expectedGrossProfit)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
