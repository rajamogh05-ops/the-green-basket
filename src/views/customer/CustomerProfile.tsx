import React, { useState } from 'react';
import { LogOut, Save, ShieldCheck, UserCircle2 } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { canAccessAdmin, ROLE_LABELS } from '../../utils/rbac';

export const CustomerProfile: React.FC<{ onSwitchToAdmin?: () => void }> = ({
  onSwitchToAdmin,
}) => {
  const { state, currentUser, saveCustomerProfile, logout } = useApp();
  const [name, setName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '+91 ');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [society, setSociety] = useState(
    currentUser?.society || state.settings.societies[0] || ''
  );
  const [flatNumber, setFlatNumber] = useState(currentUser?.flatNumber || '');
  const [address, setAddress] = useState(currentUser?.address || '');
  const [instructions, setInstructions] = useState(currentUser?.deliveryInstructions || '');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveCustomerProfile({
      name,
      phone,
      email,
      society,
      flatNumber,
      address,
      deliveryInstructions: instructions,
      completeProfile: true,
    });
  };

  return (
    <div className="stack-md animate-in" style={{ maxWidth: 640 }}>
      <div className="card">
        <div className="row-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <UserCircle2 size={44} color="var(--green-700)" />
            <div>
              <h1 style={{ fontSize: '1.15rem', fontWeight: 700 }}>{currentUser?.name}</h1>
              <div className="muted" style={{ fontSize: '0.82rem' }}>
                {currentUser?.phone} · {currentUser ? ROLE_LABELS[currentUser.role] : ''}
              </div>
            </div>
          </div>
          {canAccessAdmin(currentUser) && onSwitchToAdmin && (
            <button type="button" className="btn btn-soft btn-sm" onClick={onSwitchToAdmin}>
              <ShieldCheck size={15} /> Admin Panel
            </button>
          )}
        </div>
      </div>

      <form className="card" onSubmit={handleSave}>
        <h2 className="card-title" style={{ marginBottom: 14 }}>
          Edit Residential Profile
        </h2>
        <div className="field">
          <label htmlFor="ed-name">Full Name</label>
          <input id="ed-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="form-grid-2" style={{ marginBottom: 14 }}>
          <div className="field">
            <label htmlFor="ed-phone">Mobile (+91)</label>
            <input id="ed-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="ed-email">Email</label>
            <input id="ed-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </div>
        <div className="form-grid-2" style={{ marginBottom: 14 }}>
          <div className="field">
            <label htmlFor="ed-soc">Society / Community</label>
            <select id="ed-soc" className="select" value={society} onChange={(e) => setSociety(e.target.value)}>
              {state.settings.societies.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ed-flat">Flat / House No.</label>
            <input id="ed-flat" className="input" value={flatNumber} onChange={(e) => setFlatNumber(e.target.value)} required />
          </div>
        </div>
        <div className="field">
          <label htmlFor="ed-addr">Delivery Address</label>
          <textarea id="ed-addr" className="textarea" value={address} onChange={(e) => setAddress(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="ed-inst">Delivery Instructions</label>
          <input id="ed-inst" className="input" value={instructions} onChange={(e) => setInstructions(e.target.value)} />
        </div>
        <div className="row-gap">
          <button type="submit" className="btn btn-primary">
            <Save size={16} /> Save Changes
          </button>
          <button type="button" className="btn btn-danger-outline" onClick={logout}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </form>
    </div>
  );
};
