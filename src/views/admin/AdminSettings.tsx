import React, { useState } from 'react';
import { ArrowLeft, Database, RefreshCw, Save } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { isFirebaseConfigured } from '../../firebase/config';

export const AdminSettings: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { state, saveSettings, resetDemoData } = useApp();
  const [businessName, setBusinessName] = useState(state.settings.businessName);
  const [upiId, setUpiId] = useState(state.settings.upiId);
  const [upiPayeeName, setUpiPayeeName] = useState(state.settings.upiPayeeName);
  const [defaultWastagePercent, setDefaultWastagePercent] = useState(
    String(state.settings.defaultWastagePercent)
  );
  const [deliverySlotText, setDeliverySlotText] = useState(state.settings.deliverySlotText);
  const [supportPhone, setSupportPhone] = useState(state.settings.supportPhone);
  const [societiesText, setSocietiesText] = useState(state.settings.societies.join('\n'));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveSettings({
      businessName: businessName.trim(),
      upiId: upiId.trim(),
      upiPayeeName: upiPayeeName.trim(),
      defaultWastagePercent: Math.max(0, Math.min(40, Number(defaultWastagePercent) || 5)),
      deliverySlotText: deliverySlotText.trim(),
      supportPhone: supportPhone.trim(),
      societies: societiesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    });
  };

  return (
    <div className="stack-md animate-in" style={{ maxWidth: 680 }}>
      <div className="page-header">
        <div className="row-gap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            <ArrowLeft size={15} /> More
          </button>
          <h1 className="page-title">App & UPI Settings</h1>
        </div>
      </div>

      <div className="card">
        <div className="row-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Database size={20} color="var(--green-700)" />
            <div>
              <strong>Backend Connection Status</strong>
              <div className="muted" style={{ fontSize: '0.82rem' }}>
                {isFirebaseConfigured
                  ? 'Connected to live Firebase project.'
                  : 'Running in persistent Local Demo Mode. Add VITE_FIREBASE_* keys to .env.local to connect your live Firebase project.'}
              </div>
            </div>
          </div>
          <span className={`pill ${isFirebaseConfigured ? 'pill-green' : 'pill-amber'}`}>
            {isFirebaseConfigured ? 'Live Firebase' : 'Demo Mode'}
          </span>
        </div>
      </div>

      <form className="card" onSubmit={handleSave}>
        <h2 className="card-title" style={{ marginBottom: 14 }}>Business & Manual UPI Configuration</h2>
        <div className="form-grid-2" style={{ marginBottom: 14 }}>
          <div className="field">
            <label>Business Name</label>
            <input className="input" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required />
          </div>
          <div className="field">
            <label>Support Phone (+91)</label>
            <input className="input" value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} />
          </div>
        </div>
        <div className="form-grid-2" style={{ marginBottom: 14 }}>
          <div className="field">
            <label>Business UPI ID (for QR & Manual Top-Ups)</label>
            <input className="input" value={upiId} onChange={(e) => setUpiId(e.target.value)} required />
          </div>
          <div className="field">
            <label>UPI Payee Name</label>
            <input className="input" value={upiPayeeName} onChange={(e) => setUpiPayeeName(e.target.value)} required />
          </div>
        </div>
        <div className="form-grid-2" style={{ marginBottom: 14 }}>
          <div className="field">
            <label>Default Mandi Wastage Buffer (%)</label>
            <input className="input tabular" type="number" min={0} max={40} value={defaultWastagePercent} onChange={(e) => setDefaultWastagePercent(e.target.value)} />
          </div>
          <div className="field">
            <label>Delivery Window Text</label>
            <input className="input" value={deliverySlotText} onChange={(e) => setDeliverySlotText(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label>Supported Residential Societies (one per line)</label>
          <textarea className="textarea" value={societiesText} onChange={(e) => setSocietiesText(e.target.value)} />
        </div>
        <div className="row-gap">
          <button type="submit" className="btn btn-primary">
            <Save size={16} /> Save Settings
          </button>
          <button type="button" className="btn btn-secondary" onClick={resetDemoData}>
            <RefreshCw size={15} /> Reset Demo Data
          </button>
        </div>
      </form>
    </div>
  );
};
