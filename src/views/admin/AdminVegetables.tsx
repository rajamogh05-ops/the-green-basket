import React, { useState } from 'react';
import { ArrowLeft, Edit2, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import type { Product } from '../../types';
import { formatINR } from '../../utils/format';
import { Modal } from '../../components/Modal';

export const AdminVegetables: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { state, saveProduct, saveCategory, removeCategory } = useApp();
  const [tab, setTab] = useState<'products' | 'categories'>('products');
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const openNew = () =>
    setEditing({
      name: '',
      hindiName: '',
      categoryId: state.categories[0]?.id || '',
      pricePerKg: 40,
      availableWeights: [250, 500, 1000, 2000],
      allowCustomWeight: true,
      availability: 'in_stock',
      stockKg: 25,
      description: '',
      imageUrl: '/images/tomato.jpg',
      featured: false,
    });

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const ok = saveProduct({
      id: editing.id,
      name: editing.name || '',
      hindiName: editing.hindiName || '',
      categoryId: editing.categoryId || state.categories[0]?.id || '',
      pricePerKg: Number(editing.pricePerKg) || 0,
      availableWeights: editing.availableWeights?.length ? editing.availableWeights : [250, 500, 1000],
      allowCustomWeight: Boolean(editing.allowCustomWeight),
      availability: editing.availability || 'in_stock',
      stockKg: Number(editing.stockKg) || 0,
      description: editing.description || '',
      imageUrl: editing.imageUrl || '/images/tomato.jpg',
      featured: Boolean(editing.featured),
    });
    if (ok) setEditing(null);
  };

  return (
    <div className="stack-md animate-in">
      <div className="page-header">
        <div className="row-gap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            <ArrowLeft size={15} /> More
          </button>
          <h1 className="page-title">Vegetable Management</h1>
        </div>
        {tab === 'products' && (
          <button type="button" className="btn btn-primary btn-sm" onClick={openNew}>
            <Plus size={15} /> Add Vegetable
          </button>
        )}
      </div>

      <div className="callout callout-info">
        Updating a catalogue selling price affects only <strong>new</strong> orders. All existing
        customer orders preserve their original order-time price snapshot.
      </div>

      <div className="chip-row">
        <button type="button" className={`chip ${tab === 'products' ? 'active' : ''}`} onClick={() => setTab('products')}>
          Vegetables ({state.products.length})
        </button>
        <button type="button" className={`chip ${tab === 'categories' ? 'active' : ''}`} onClick={() => setTab('categories')}>
          Categories ({state.categories.length})
        </button>
      </div>

      {tab === 'products' ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Vegetable</th>
                <th>Category</th>
                <th>Selling Rate</th>
                <th>Stock</th>
                <th>Availability</th>
                <th>Edit</th>
              </tr>
            </thead>
            <tbody>
              {state.products.map((p) => {
                const cat = state.categories.find((c) => c.id === p.categoryId);
                return (
                  <tr key={p.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          style={{ width: 38, height: 38, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }}
                        />
                        <div>
                          <strong>{p.name}</strong>
                          <div className="muted" style={{ fontSize: '0.74rem' }}>{p.hindiName}</div>
                        </div>
                      </div>
                    </td>
                    <td>{cat?.name || '—'}</td>
                    <td className="tabular" style={{ fontWeight: 700 }}>{formatINR(p.pricePerKg)}/kg</td>
                    <td className="tabular">{p.stockKg} kg</td>
                    <td>
                      <span
                        className={`pill ${
                          p.availability === 'in_stock'
                            ? 'pill-green'
                            : p.availability === 'low_stock'
                              ? 'pill-amber'
                              : 'pill-red'
                        }`}
                      >
                        {p.availability.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td>
                      <button type="button" className="btn btn-soft btn-sm" onClick={() => setEditing(p)}>
                        <Edit2 size={14} /> Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="stack-md">
          <form
            className="card"
            onSubmit={(e) => {
              e.preventDefault();
              if (!catName.trim()) return;
              if (
                saveCategory({
                  name: catName.trim(),
                  description: catDesc.trim(),
                  sortOrder: state.categories.length + 1,
                  isActive: true,
                })
              ) {
                setCatName('');
                setCatDesc('');
              }
            }}
          >
            <h3 className="card-title" style={{ marginBottom: 10 }}>Add New Category</h3>
            <div className="form-grid-2">
              <input className="input input-sm" placeholder="Category name" value={catName} onChange={(e) => setCatName(e.target.value)} required />
              <input className="input input-sm" placeholder="Short description" value={catDesc} onChange={(e) => setCatDesc(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" style={{ marginTop: 10 }}>
              <Plus size={15} /> Create Category
            </button>
          </form>

          <div className="stack-sm">
            {state.categories.map((c) => {
              const count = state.products.filter((p) => p.categoryId === c.id).length;
              return (
                <div key={c.id} className="card card-tight row-between">
                  <div>
                    <strong>{c.name}</strong>
                    <div className="muted" style={{ fontSize: '0.78rem' }}>{c.description} · {count} vegetables</div>
                  </div>
                  <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => removeCategory(c.id)}>
                    <Trash2 size={14} /> Remove
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? `Edit ${editing.name}` : 'Add New Vegetable'}
      >
        {editing && (
          <form onSubmit={handleSaveProduct} className="stack-sm">
            <div className="form-grid-2">
              <div className="field">
                <label>English Name *</label>
                <input className="input" value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required />
              </div>
              <div className="field">
                <label>Hindi Name</label>
                <input className="input" value={editing.hindiName || ''} onChange={(e) => setEditing({ ...editing, hindiName: e.target.value })} placeholder="e.g., टमाटर" />
              </div>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label>Category</label>
                <select className="select" value={editing.categoryId || ''} onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}>
                  {state.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Selling Price (₹/kg) *</label>
                <input className="input tabular" type="number" min={1} value={editing.pricePerKg ?? ''} onChange={(e) => setEditing({ ...editing, pricePerKg: Number(e.target.value) })} required />
              </div>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label>Availability</label>
                <select className="select" value={editing.availability || 'in_stock'} onChange={(e) => setEditing({ ...editing, availability: e.target.value as Product['availability'] })}>
                  <option value="in_stock">In Stock</option>
                  <option value="low_stock">Low Stock</option>
                  <option value="out_of_stock">Out of Stock</option>
                </select>
              </div>
              <div className="field">
                <label>Stock (kg)</label>
                <input className="input tabular" type="number" min={0} value={editing.stockKg ?? 0} onChange={(e) => setEditing({ ...editing, stockKg: Number(e.target.value) })} />
              </div>
            </div>
            <div className="field">
              <label>Description</label>
              <textarea className="textarea" value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </div>
            <div className="row-gap">
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.86rem' }}>
                <input type="checkbox" checked={Boolean(editing.featured)} onChange={(e) => setEditing({ ...editing, featured: e.target.checked })} />
                Show in Featured Picks
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.86rem' }}>
                <input type="checkbox" checked={Boolean(editing.allowCustomWeight)} onChange={(e) => setEditing({ ...editing, allowCustomWeight: e.target.checked })} />
                Allow Custom Weight
              </label>
            </div>
            <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: 8 }}>
              Save Vegetable
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
};
