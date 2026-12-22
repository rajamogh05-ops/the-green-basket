import React, { useState } from 'react';
import { Plus, ShoppingBag } from 'lucide-react';
import type { Product } from '../../types';
import { calcLinePrice, formatINR, formatWeight } from '../../utils/format';
import { useApp } from '../../store/AppContext';
import { Modal } from '../../components/Modal';

export const ProductCard: React.FC<{ product: Product }> = ({ product }) => {
  const { addToCart, state } = useApp();
  const [selectedWeight, setSelectedWeight] = useState<number>(
    product.availableWeights.includes(500)
      ? 500
      : product.availableWeights[0] || 500
  );
  const [customOpen, setCustomOpen] = useState(false);
  const [customGrams, setCustomGrams] = useState('750');

  const inCart = state.cart.find((c) => c.productId === product.id);
  const isOut = product.availability === 'out_of_stock';
  const calculated = calcLinePrice(product.pricePerKg, selectedWeight);

  return (
    <>
      <article className="product-card">
        <div className="product-img-wrap">
          <img
            src={product.imageUrl}
            alt={`${product.name} (${product.hindiName})`}
          />
          {product.availability === 'low_stock' && (
            <span className="pill pill-amber product-stock-tag">Low stock</span>
          )}
          {isOut && (
            <span className="pill pill-red product-stock-tag">Out of stock</span>
          )}
        </div>

        <div className="product-body">
          <div>
            <div className="product-name">{product.name}</div>
            <div className="product-hindi">{product.hindiName}</div>
          </div>

          <div className="weight-row" role="group" aria-label={`Quantity options for ${product.name}`}>
            {product.availableWeights.slice(0, 4).map((w) => (
              <button
                key={w}
                type="button"
                className={`weight-pill ${selectedWeight === w ? 'active' : ''}`}
                onClick={() => setSelectedWeight(w)}
                disabled={isOut}
              >
                {formatWeight(w)}
              </button>
            ))}
            {product.allowCustomWeight && (
              <button
                type="button"
                className={`weight-pill ${
                  !product.availableWeights.includes(selectedWeight) ? 'active' : ''
                }`}
                onClick={() => setCustomOpen(true)}
                disabled={isOut}
              >
                Custom
              </button>
            )}
          </div>

          <div className="product-price-row">
            <div>
              <span className="product-price tabular">{formatINR(calculated)}</span>
              <span className="product-unit"> · {formatINR(product.pricePerKg)}/kg</span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm btn-block"
            style={{ marginTop: 4 }}
            disabled={isOut}
            onClick={() => addToCart(product.id, selectedWeight)}
          >
            {inCart ? (
              <>
                <ShoppingBag size={14} /> Add ({formatWeight(inCart.weightGrams)} in cart)
              </>
            ) : (
              <>
                <Plus size={15} /> Add {formatWeight(selectedWeight)}
              </>
            )}
          </button>
        </div>
      </article>

      <Modal
        open={customOpen}
        onClose={() => setCustomOpen(false)}
        title={`Custom Quantity — ${product.name}`}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCustomOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                const g = parseInt(customGrams, 10);
                if (Number.isFinite(g) && g >= 100 && g <= 15000) {
                  setSelectedWeight(g);
                  setCustomOpen(false);
                }
              }}
            >
              Use {formatWeight(parseInt(customGrams, 10) || 0)}
            </button>
          </>
        }
      >
        <div className="field">
          <label htmlFor={`custom-w-${product.id}`}>Weight in grams (100 g – 15,000 g)</label>
          <input
            id={`custom-w-${product.id}`}
            className="input tabular"
            type="number"
            min={100}
            max={15000}
            step={50}
            value={customGrams}
            onChange={(e) => setCustomGrams(e.target.value)}
          />
        </div>
        <p className="secondary" style={{ fontSize: '0.88rem' }}>
          Estimated price:{' '}
          <strong className="tabular">
            {formatINR(calcLinePrice(product.pricePerKg, Math.max(0, parseInt(customGrams, 10) || 0)))}
          </strong>{' '}
          ({formatINR(product.pricePerKg)}/kg)
        </p>
      </Modal>
    </>
  );
};
