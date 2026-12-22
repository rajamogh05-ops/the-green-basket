import React, { useState } from 'react';
import { Home, MapPin } from 'lucide-react';
import { useApp } from '../store/AppContext';

export const ProfileSetupView: React.FC = () => {
  const { state, currentUser, saveCustomerProfile, logout } = useApp();
  const [name, setName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState((currentUser?.phone || '').replace(/^\+91\s*/, ''));
  const [email, setEmail] = useState(currentUser?.email || '');
  const [society, setSociety] = useState(
    currentUser?.society || state.settings.societies[0] || ''
  );
  const [flatNumber, setFlatNumber] = useState(currentUser?.flatNumber || '');
  const [address, setAddress] = useState(currentUser?.address || '');
  const [deliveryInstructions, setDeliveryInstructions] = useState(
    currentUser?.deliveryInstructions || ''
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveCustomerProfile({
      name,
      phone,
      email,
      society,
      flatNumber,
      address,
      deliveryInstructions,
      completeProfile: true,
    });
  };

  return (
    <div className="auth-page">
      <div className="auth-shell" style={{ maxWidth: 500 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: 'var(--green-50)',
              color: 'var(--green-700)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Home size={22} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.22rem', fontWeight: 700 }}>Complete Your Delivery Profile</h1>
            <p className="muted" style={{ fontSize: '0.84rem' }}>
              Asked only once — we will remember your society & flat next time.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="prof-name">Full Name *</label>
            <input
              id="prof-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Priya Sharma"
              required
            />
          </div>

          <div className="form-grid-2" style={{ marginBottom: 14 }}>
            <div className="field">
              <label htmlFor="prof-phone">Mobile (+91) *</label>
              <input
                id="prof-phone"
                className="input"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98112 33445"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="prof-email">Email</label>
              <input
                id="prof-email"
                className="input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
              />
            </div>
          </div>

          <div className="form-grid-2" style={{ marginBottom: 14 }}>
            <div className="field">
              <label htmlFor="prof-society">Society / Community *</label>
              <select
                id="prof-society"
                className="select"
                value={society}
                onChange={(e) => setSociety(e.target.value)}
                required
              >
                {state.settings.societies.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="prof-flat">Flat / House No. *</label>
              <input
                id="prof-flat"
                className="input"
                value={flatNumber}
                onChange={(e) => setFlatNumber(e.target.value)}
                placeholder="e.g., A-402"
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="prof-addr">Full Delivery Address *</label>
            <textarea
              id="prof-addr"
              className="textarea"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Tower, Floor, Society Name, Area, PIN code"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="prof-instr">Delivery Instructions (Optional)</label>
            <input
              id="prof-instr"
              className="input"
              value={deliveryInstructions}
              onChange={(e) => setDeliveryInstructions(e.target.value)}
              placeholder="e.g., Leave near door if bell is muted"
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block">
            <MapPin size={16} /> Save Profile & Start Ordering
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-block btn-sm"
            style={{ marginTop: 10 }}
            onClick={logout}
          >
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
};
