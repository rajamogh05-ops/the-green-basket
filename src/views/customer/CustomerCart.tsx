import React, { useMemo, useState } from 'react';
import { Minus, Plus, ShoppingCart, Trash2, AlertTriangle, Wallet, MapPin, ShieldCheck } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { calcLinePrice, formatINR, formatWeight, roundMoney } from '../../utils/format';

interface Props {
  onGoWallet: () => void;
  onOrderPlaced: (orderId: string) => void;
  onBrowse: () => void;
}

export const CustomerCart: React.FC<Props> = ({ onGoWallet, onOrderPlaced, onBrowse }) => {
  const { state, currentUser, updateCartWeight, removeFromCart, placeOrder } = useApp();
  const [address, setAddress] = useState(currentUser?.address || '');
  const [flatNumber, setFlatNumber] = useState(currentUser?.flatNumber || '');
  const [instructions, setInstructions] = useState(currentUser?.deliveryInstructions || '');
  const [editingAddr, setEditingAddr] = useState(false);

  const enriched = useMemo(() => {
    return state.cart
      .map((ci) => {
        const product = state.products.find((p) => p.id === ci.productId);
        if (!product) return null;
        return {
          ...ci,
          product,
          lineTotal: calcLinePrice(product.pricePerKg, ci.weightGrams),
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [state.cart, state.products]);

  const estimatedTotal = roundMoney(enriched.reduce((s, x) => s + x.lineTotal, 0));
  const walletBalance = currentUser?.walletBalance ?? 0;
  const isInsufficient = walletBalance < estimatedTotal;
  const shortfall = roundMoney(estimatedTotal - walletBalance);

  const handleCheckout = () => {
    if (isInsufficient) return;
    const res = placeOrder({
      address: address || currentUser?.address,
      flatNumber: flatNumber || currentUser?.flatNumber,
      deliveryInstructions: instructions,
    });
    if (res.ok && res.orderId) {
      onOrderPlaced(res.orderId);
    }
  };

  if (enriched.length === 0) {
    return (
      <div className="card empty-state animate-in">
        <ShoppingCart size={38} />
        <h4>Your basket is empty</h4>
        <p>Add fresh daily vegetables from the mandi catalogue to place a community order.</p>
        <button type="button" className="btn btn-primary" onClick={onBrowse}>
          Browse Vegetables
        </button>
      </div>
    );
  }

  return (
    <div className="stack-md animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Shopping Cart & Checkout</h1>
          <p className="muted" style={{ fontSize: '0.84rem' }}>
            Prepaid strictly via The Green Basket Wallet · Final bill adjusted after weighing
          </p>
        </div>
      </div>

      {/* Itemised Cart */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Itemised Basket ({enriched.length})</h2>
        </div>
        {enriched.map((item) => (
          <div key={item.productId} className="cart-item">
            <img src={item.product.imageUrl} alt={item.product.name} className="cart-thumb" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{item.product.name}</div>
              <div className="muted" style={{ fontSize: '0.76rem' }}>
                {item.product.hindiName} · {formatINR(item.product.pricePerKg)}/kg
              </div>
              <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
                <div className="qty-stepper">
                  <button
                    type="button"
                    aria-label={`Decrease quantity for ${item.product.name}`}
                    onClick={() => updateCartWeight(item.productId, item.weightGrams - 250)}
                  >
                    <Minus size={14} />
                  </button>
                  <span className="tabular">{formatWeight(item.weightGrams)}</span>
                  <button
                    type="button"
                    aria-label={`Increase quantity for ${item.product.name}`}
                    onClick={() => updateCartWeight(item.productId, item.weightGrams + 250)}
                  >
                    <Plus size={14} />
                  </button>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${item.product.name}`}
                  onClick={() => removeFromCart(item.productId)}
                  style={{ color: 'var(--red-600)', padding: 6 }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
            <div className="tabular" style={{ fontWeight: 700, fontSize: '0.96rem', flexShrink: 0 }}>
              {formatINR(item.lineTotal)}
            </div>
          </div>
        ))}
      </section>

      {/* Delivery Confirmation */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <MapPin size={16} color="var(--green-700)" /> Delivery Address
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setEditingAddr((v) => !v)}
          >
            {editingAddr ? 'Done' : 'Change'}
          </button>
        </div>

        {!editingAddr ? (
          <div style={{ fontSize: '0.9rem' }}>
            <strong>
              {currentUser?.name} · {flatNumber || currentUser?.flatNumber}
            </strong>
            <div className="secondary" style={{ marginTop: 2 }}>
              {address || currentUser?.address}
            </div>
            {instructions && (
              <div className="muted" style={{ fontSize: '0.8rem', marginTop: 4 }}>
                Note: {instructions}
              </div>
            )}
          </div>
        ) : (
          <div className="stack-sm">
            <div className="field">
              <label htmlFor="chk-flat">Flat / House Number</label>
              <input
                id="chk-flat"
                className="input"
                value={flatNumber}
                onChange={(e) => setFlatNumber(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="chk-addr">Full Address</label>
              <textarea
                id="chk-addr"
                className="textarea"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="chk-inst">Delivery Instructions</label>
              <input
                id="chk-inst"
                className="input"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />
            </div>
          </div>
        )}
      </section>

      {/* Bill & Wallet Payment Summary */}
      <section className="card">
        <h2 className="card-title" style={{ marginBottom: 12 }}>
          Estimated Bill & Wallet Payment
        </h2>
        <div className="stack-sm" style={{ fontSize: '0.92rem' }}>
          <div className="row-between">
            <span className="secondary">Vegetables subtotal ({enriched.length} items)</span>
            <span className="tabular">{formatINR(estimatedTotal)}</span>
          </div>
          <div className="row-between">
            <span className="secondary">Community delivery fee</span>
            <span className="pill pill-green">Free</span>
          </div>
          <div className="divider" />
          <div className="row-between" style={{ fontSize: '1.08rem', fontWeight: 700 }}>
            <span>Estimated Total</span>
            <span className="tabular">{formatINR(estimatedTotal)}</span>
          </div>
          <div className="row-between" style={{ paddingTop: 4 }}>
            <span className="secondary" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Wallet size={15} /> Available Wallet Balance
            </span>
            <strong
              className="tabular"
              style={{ color: isInsufficient ? 'var(--red-700)' : 'var(--green-800)' }}
            >
              {formatINR(walletBalance)}
            </strong>
          </div>
        </div>

        {isInsufficient ? (
          <div className="callout callout-error" style={{ marginTop: 14 }}>
            <AlertTriangle size={18} />
            <div style={{ flex: 1 }}>
              <strong>Insufficient wallet balance</strong>
              <div>
                Please add at least <strong>{formatINR(shortfall)}</strong> via manual UPI top-up
                to place this order. Full-order Cash on Delivery is not available.
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ marginTop: 10 }}
                onClick={onGoWallet}
              >
                Add Money to Wallet
              </button>
            </div>
          </div>
        ) : (
          <div className="callout callout-info" style={{ marginTop: 14 }}>
            <ShieldCheck size={18} />
            <div>
              No full-order COD. Your order is prepaid from your wallet. After mandi weighing, any
              lower bill difference is refunded to your wallet automatically after approval.
            </div>
          </div>
        )}

        <button
          type="button"
          className="btn btn-primary btn-block"
          style={{ marginTop: 14 }}
          disabled={isInsufficient}
          onClick={handleCheckout}
        >
          Pay {formatINR(estimatedTotal)} from Wallet & Place Order
        </button>
      </section>
    </div>
  );
};
