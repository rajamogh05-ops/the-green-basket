import React, { useState } from 'react';
import { Phone, ShieldCheck, ArrowRight, Info } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { isFirebaseConfigured } from '../firebase/config';
import { ROLE_LABELS } from '../utils/rbac';

export const AuthView: React.FC = () => {
  const { state, loginAsExisting, loginWithGoogleMock, loginWithPhoneOtpMock, notify } = useApp();
  const [mode, setMode] = useState<'phone' | 'google'>('phone');
  const [phone, setPhone] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState('');
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, '');
    if (digits.length !== 10) {
      notify('Enter a valid 10-digit Indian mobile number.', 'error');
      return;
    }
    setOtpStep(true);
    notify('Demo OTP sent! Enter 123456 to continue.', 'info');
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.trim() !== '123456') {
      notify('Please enter OTP 123456 (demo verification code).', 'error');
      return;
    }
    loginWithPhoneOtpMock(phone);
  };

  const handleGoogleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleEmail.includes('@')) {
      notify('Enter a valid Google email address.', 'error');
      return;
    }
    loginWithGoogleMock(googleEmail, googleName || googleEmail.split('@')[0]);
  };

  const demoUsers = [
    { id: 'u_cust_1', note: 'Customer · ₹1,240 wallet' },
    { id: 'u_cust_2', note: 'Customer · ₹14 due' },
    { id: 'u_superadmin', note: 'Owner · Full access' },
    { id: 'u_finance_mgr', note: 'Finance · Top-ups & refunds' },
    { id: 'u_order_mgr', note: 'Orders & packing' },
    { id: 'u_rider_1', note: 'Rider · Assigned deliveries' },
  ];

  return (
    <div className="auth-page">
      <div className="auth-shell">
        <div className="auth-brand">
          <img src="/images/logo.jpg" alt="The Green Basket" />
          <h1>The Green Basket</h1>
          <p className="muted" style={{ fontSize: '0.88rem', marginTop: 4 }}>
            Fresh wholesale mandi vegetables for your society
          </p>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Sign in method">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'phone'}
            className={`auth-tab ${mode === 'phone' ? 'active' : ''}`}
            onClick={() => {
              setMode('phone');
              setOtpStep(false);
            }}
          >
            Mobile OTP (+91)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'google'}
            className={`auth-tab ${mode === 'google' ? 'active' : ''}`}
            onClick={() => setMode('google')}
          >
            Google Sign-In
          </button>
        </div>

        {mode === 'phone' ? (
          !otpStep ? (
            <form onSubmit={handleSendOtp}>
              <div className="field">
                <label htmlFor="auth-phone">Mobile Number (India)</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <div
                    style={{
                      minHeight: 44,
                      padding: '0 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-strong)',
                      background: 'var(--bg-canvas)',
                      display: 'flex',
                      alignItems: 'center',
                      fontWeight: 600,
                      fontSize: '0.92rem',
                      flexShrink: 0,
                    }}
                  >
                    +91
                  </div>
                  <input
                    id="auth-phone"
                    className="input"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="98112 33445"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    required
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary btn-block">
                <Phone size={18} /> Send OTP <ArrowRight size={16} />
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp}>
              <div className="callout callout-info" style={{ marginBottom: 14 }}>
                <Info size={16} />
                <div>
                  OTP sent to <strong>+91 {phone}</strong>. For local demo testing, enter{' '}
                  <strong>123456</strong>.
                </div>
              </div>
              <div className="field">
                <label htmlFor="auth-otp">6-Digit OTP</label>
                <input
                  id="auth-otp"
                  className="input tabular"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  autoFocus
                  required
                />
              </div>
              <div className="stack-sm">
                <button type="submit" className="btn btn-primary btn-block">
                  Verify & Continue
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-block btn-sm"
                  onClick={() => setOtpStep(false)}
                >
                  Change mobile number
                </button>
              </div>
            </form>
          )
        ) : (
          <form onSubmit={handleGoogleSubmit}>
            <div className="field">
              <label htmlFor="auth-g-email">Google Email</label>
              <input
                id="auth-g-email"
                className="input"
                type="email"
                placeholder="name@gmail.com"
                value={googleEmail}
                onChange={(e) => setGoogleEmail(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="auth-g-name">Full Name (for new accounts)</label>
              <input
                id="auth-g-name"
                className="input"
                type="text"
                placeholder="e.g., Meera Nair"
                value={googleName}
                onChange={(e) => setGoogleName(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-block">
              Continue with Google
            </button>
            <p className="muted" style={{ fontSize: '0.76rem', marginTop: 8, textAlign: 'center' }}>
              Existing completed profiles skip residential setup automatically.
            </p>
          </form>
        )}

        <div className="demo-accounts">
          <div className="row-between">
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-secondary)' }}>
              {isFirebaseConfigured ? 'Firebase connected' : 'Local Demo Mode — Quick Switch'}
            </span>
            <span className="pill pill-green">
              <ShieldCheck size={12} /> RBAC Active
            </span>
          </div>
          <div className="demo-account-grid">
            {demoUsers.map((d) => {
              const u = state.users.find((x) => x.id === d.id);
              if (!u) return null;
              return (
                <button
                  key={d.id}
                  type="button"
                  className="demo-btn"
                  onClick={() => loginAsExisting(u.id)}
                >
                  <strong>{u.name.split(' ')[0]} · {ROLE_LABELS[u.role].split(' ')[0]}</strong>
                  <span>{d.note}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <p className="muted" style={{ fontSize: '0.75rem', marginTop: 14, textAlign: 'center' }}>
        INR (₹) · India (+91) · Prepaid Society Wallet Ordering
      </p>
    </div>
  );
};
