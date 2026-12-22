import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export const QrCodeDisplay: React.FC<{ value: string; label?: string }> = ({ value, label }) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: 220,
      margin: 1,
      color: { dark: '#14261C', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [value]);

  if (!dataUrl) {
    return (
      <div
        style={{
          width: 196,
          height: 196,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#fff',
          borderRadius: 10,
          border: '1px solid var(--border-subtle)',
          fontSize: '0.82rem',
          color: 'var(--ink-muted)',
        }}
      >
        Generating UPI QR…
      </div>
    );
  }
  return <img src={dataUrl} alt={label || 'UPI Payment QR code'} />;
};
