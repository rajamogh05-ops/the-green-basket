import React, { useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { formatINR, formatKg, roundMoney, todayISO } from '../../utils/format';
import { Modal } from '../../components/Modal';

export const AdminPurchases: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { state, savePurchase } = useApp();
  const [open, setOpen] = useState(false);
  const [productId, setProductId] = useState(state.products[0]?.id || '');
  const [price, setPrice] = useState('25');
  const [qty, setQty] = useState('10');
  const [wastage, setWastage] = useState('0.5');
  const [supplier, setSupplier] = useState('Gultekdi Market Yard');
  const [purchaseDate, setPurchaseDate] = useState(todayISO());

  const selectedProduct = state.products.find((p) => p.id === productId);
  const totalSpend = roundMoney(state.purchases.reduce((s, p) => s + p.totalPurchaseCost, 0));
  const totalWastageKg = roundMoney(state.purchases.reduce((s, p) => s + p.wastageQtyKg, 0));
  const totalSellingValue = roundMoney(
    state.purchases.reduce((s, p) => s + p.usableQtyKg * p.sellingPricePerKg, 0)
  );
  const estMargin = roundMoney(totalSellingValue - totalSpend);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    const ok = savePurchase({
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      purchasePricePerKg: Number(price),
      purchasedQtyKg: Number(qty),
      wastageQtyKg: Number(wastage) || 0,
      sellingPricePerKg: selectedProduct.pricePerKg,
      unit: 'kg',
      purchaseDate,
      supplier,
    });
    if (ok) setOpen(false);
  };

  return (
    <div className="stack-md animate-in">
      <div className="page-header">
        <div className="row-gap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            <ArrowLeft size={15} /> More
          </button>
          <div>
            <h1 className="page-title">Mandi Purchase Management</h1>
            <p className="muted" style={{ fontSize: '0.82rem' }}>
              Actual mandi buying costs kept strictly separate from customer selling prices
            </p>
          </div>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>
          <Plus size={15} /> Record Purchase
        </button>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Total Purchase Spend</span>
          <strong className="kpi-value tabular">{formatINR(totalSpend)}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Usable Selling Value</span>
          <strong className="kpi-value tabular">{formatINR(totalSellingValue)}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Est. Gross Margin</span>
          <strong className="kpi-value tabular" style={{ color: 'var(--green-700)' }}>
            {formatINR(estMargin)}
          </strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Recorded Wastage</span>
          <strong className="kpi-value tabular" style={{ color: 'var(--amber-700)' }}>
            {formatKg(totalWastageKg)}
          </strong>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Vegetable</th>
              <th>Mandi Rate</th>
              <th>Bought / Wastage / Usable</th>
              <th>Cost / Usable kg</th>
              <th>Total Cost</th>
              <th>Selling Rate</th>
              <th>Supplier</th>
            </tr>
          </thead>
          <tbody>
            {state.purchases.map((p) => (
              <tr key={p.id}>
                <td className="muted" style={{ fontSize: '0.78rem', whiteSpace: 'nowrap' }}>{p.purchaseDate}</td>
                <td><strong>{p.productName}</strong></td>
                <td className="tabular">{formatINR(p.purchasePricePerKg)}/kg</td>
                <td className="tabular" style={{ fontSize: '0.82rem' }}>
                  {formatKg(p.purchasedQtyKg)} / {formatKg(p.wastageQtyKg)} / <strong>{formatKg(p.usableQtyKg)}</strong>
                </td>
                <td className="tabular">{formatINR(p.actualCostPerUsableKg, true)}</td>
                <td className="tabular" style={{ fontWeight: 700 }}>{formatINR(p.totalPurchaseCost)}</td>
                <td className="tabular" style={{ color: 'var(--green-800)' }}>{formatINR(p.sellingPricePerKg)}/kg</td>
                <td className="muted" style={{ fontSize: '0.78rem' }}>{p.supplier || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Record Mandi Purchase">
        <form onSubmit={handleSubmit} className="stack-sm">
          <div className="field">
            <label>Vegetable</label>
            <select className="select" value={productId} onChange={(e) => setProductId(e.target.value)}>
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Current sell: {formatINR(p.pricePerKg)}/kg)
                </option>
              ))}
            </select>
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label>Mandi Price (₹/kg)</label>
              <input className="input tabular" type="number" min={1} step="0.5" value={price} onChange={(e) => setPrice(e.target.value)} required />
            </div>
            <div className="field">
              <label>Purchased Qty (kg)</label>
              <input className="input tabular" type="number" min={0.5} step="0.5" value={qty} onChange={(e) => setQty(e.target.value)} required />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field">
              <label>Wastage Qty (kg)</label>
              <input className="input tabular" type="number" min={0} step="0.1" value={wastage} onChange={(e) => setWastage(e.target.value)} />
            </div>
            <div className="field">
              <label>Purchase Date</label>
              <input className="input" type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} required />
            </div>
          </div>
          <div className="field">
            <label>Supplier / Mandi Stall (Optional)</label>
            <input className="input" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary btn-block">Save Purchase Record</button>
        </form>
      </Modal>
    </div>
  );
};
