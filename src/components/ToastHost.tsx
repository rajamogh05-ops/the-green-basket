import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../store/AppContext';

export const ToastHost: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-host" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone}`}>
          {t.tone === 'success' && <CheckCircle2 size={18} style={{ flexShrink: 0 }} />}
          {t.tone === 'error' && <AlertCircle size={18} style={{ flexShrink: 0 }} />}
          {t.tone === 'info' && <Info size={18} style={{ flexShrink: 0 }} />}
          <span style={{ flex: 1 }}>{t.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            style={{ color: '#fff', opacity: 0.85, padding: 2 }}
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
};
