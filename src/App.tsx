import React, { useCallback, useEffect, useState } from 'react';
import { AppProvider, useApp } from './store/AppContext';
import { canAccessAdmin, isRider } from './utils/rbac';
import { SplashScreen } from './components/SplashScreen';
import { ToastHost } from './components/ToastHost';
import { AuthView } from './components/AuthView';
import { ProfileSetupView } from './components/ProfileSetupView';
import { CustomerShell } from './views/customer/CustomerShell';
import { AdminShell } from './views/admin/AdminShell';
import { RiderView } from './views/rider/RiderView';

const AppRouter: React.FC = () => {
  const { currentUser } = useApp();
  const [splashDone, setSplashDone] = useState(false);
  const [viewMode, setViewMode] = useState<'auto' | 'customer' | 'admin'>('auto');

  // Reset view override cleanly whenever the signed-in user changes
  useEffect(() => {
    setViewMode('auto');
  }, [currentUser?.id]);

  const finishSplash = useCallback(() => setSplashDone(true), []);

  if (!splashDone) {
    return <SplashScreen onDone={finishSplash} />;
  }

  if (!currentUser) {
    return <AuthView />;
  }

  // Delivery Staff / Rider gets ONLY the isolated rider delivery view
  if (isRider(currentUser)) {
    return <RiderView />;
  }

  // Customer profile gate — ONLY shown when profileCompleted is false
  if (currentUser.role === 'customer' && !currentUser.profileCompleted) {
    return <ProfileSetupView />;
  }

  const userCanAdmin = canAccessAdmin(currentUser);

  // Enforce RBAC: customers can never enter AdminShell even if toggled
  if (userCanAdmin && (viewMode === 'admin' || viewMode === 'auto')) {
    return <AdminShell onSwitchToCustomer={() => setViewMode('customer')} />;
  }

  return (
    <CustomerShell
      onSwitchToAdmin={userCanAdmin ? () => setViewMode('admin') : undefined}
    />
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
      <ToastHost />
    </AppProvider>
  );
}
