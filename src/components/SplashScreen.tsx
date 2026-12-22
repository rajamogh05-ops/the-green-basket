import React, { useEffect } from 'react';
import { Leaf } from 'lucide-react';

export const SplashScreen: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 950);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div className="splash-screen" role="status" aria-live="polite" aria-label="Loading The Green Basket">
      <Leaf className="splash-leaf" size={34} style={{ top: '18%', left: '16%' }} />
      <Leaf className="splash-leaf" size={28} style={{ top: '26%', right: '18%', animationDelay: '0.6s' }} />
      <Leaf className="splash-leaf" size={24} style={{ bottom: '22%', left: '22%', animationDelay: '1.1s' }} />
      <Leaf className="splash-leaf" size={32} style={{ bottom: '18%', right: '16%', animationDelay: '0.3s' }} />

      <div className="splash-logo-wrap">
        <img src="/images/logo.jpg" alt="The Green Basket logo" />
      </div>
      <div>
        <h1 style={{ fontSize: '1.5rem', color: 'var(--green-900)', letterSpacing: '-0.02em' }}>
          The Green Basket
        </h1>
        <p className="muted" style={{ fontSize: '0.88rem', marginTop: 4 }}>
          Fresh mandi vegetables for your society
        </p>
      </div>
      <div className="splash-bar" aria-hidden="true">
        <span />
      </div>
    </div>
  );
};
