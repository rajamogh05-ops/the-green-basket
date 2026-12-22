import React, { useState } from 'react';
import { useApp } from '../../store/AppContext';
import { ProductCard } from './ProductCard';

export const CustomerCategories: React.FC = () => {
  const { state } = useApp();
  const activeCats = state.categories.filter((c) => c.isActive);
  const [selectedCat, setSelectedCat] = useState<string>(activeCats[0]?.id || 'all');

  const products = state.products.filter((p) =>
    selectedCat === 'all' ? true : p.categoryId === selectedCat
  );
  const currentCat = activeCats.find((c) => c.id === selectedCat);

  return (
    <div className="stack-md animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Vegetable Categories</h1>
          <p className="muted" style={{ fontSize: '0.84rem' }}>
            Explore fresh daily produce grouped by kitchen category
          </p>
        </div>
      </div>

      <div className="chip-row" role="tablist">
        {activeCats.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`chip ${selectedCat === cat.id ? 'active' : ''}`}
            onClick={() => setSelectedCat(cat.id)}
          >
            {cat.name}
          </button>
        ))}
        <button
          type="button"
          className={`chip ${selectedCat === 'all' ? 'active' : ''}`}
          onClick={() => setSelectedCat('all')}
        >
          All Vegetables
        </button>
      </div>

      {currentCat && (
        <div className="card card-tight" style={{ background: 'var(--green-50)', borderColor: 'var(--green-100)' }}>
          <strong style={{ color: 'var(--green-900)' }}>{currentCat.name}</strong>
          <div className="secondary" style={{ fontSize: '0.84rem' }}>
            {currentCat.description}
          </div>
        </div>
      )}

      <div className="product-grid">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </div>
  );
};
