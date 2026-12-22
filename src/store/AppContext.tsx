import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AppExpense,
  AppSettings,
  AppState,
  Category,
  MandiPurchase,
  OrderStatus,
  Permission,
  Product,
  UserProfile,
  UserRole,
} from '../types';
import { uid } from '../utils/format';
import { createSeedState } from './seed';
import * as engine from './engine';

const STORAGE_KEY = 'the_green_basket_state_v1';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  state: AppState;
  currentUser: UserProfile | null;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
  notify: (message: string, tone?: ToastItem['tone']) => void;

  // Auth & Profile
  loginAsExisting: (userId: string) => void;
  loginWithGoogleMock: (email: string, name: string) => { isNew: boolean; user: UserProfile };
  loginWithPhoneOtpMock: (phone: string) => { isNew: boolean; user: UserProfile };
  logout: () => void;
  saveCustomerProfile: (patch: {
    name: string;
    phone: string;
    email: string;
    society: string;
    flatNumber: string;
    address: string;
    deliveryInstructions: string;
    completeProfile?: boolean;
  }) => boolean;

  // Cart
  addToCart: (productId: string, weightGrams: number) => void;
  updateCartWeight: (productId: string, weightGrams: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;

  // Orders & Wallet
  placeOrder: (overrides?: {
    society?: string;
    flatNumber?: string;
    address?: string;
    deliveryInstructions?: string;
  }) => { ok: boolean; orderId?: string };
  requestTopUp: (amount: number, utr: string, screenshotUrl?: string) => boolean;
  approveTopUp: (topUpId: string) => boolean;
  rejectTopUp: (topUpId: string, reason: string) => boolean;
  setOrderStatus: (orderId: string, status: OrderStatus, reason?: string) => boolean;
  assignRider: (orderId: string, riderId: string) => boolean;
  setItemPacked: (orderId: string, productId: string, packed: boolean, note?: string) => boolean;
  saveFinalBill: (orderId: string, actualWeightsByProductId: Record<string, number>) => boolean;
  refundFinalBillDifference: (orderId: string) => boolean;
  payAdditionalViaWallet: (orderId: string) => boolean;
  selectCashForDifference: (orderId: string) => boolean;
  confirmCashCollected: (orderId: string) => boolean;

  // Inventory, Mandi, Staff, Settings
  savePurchase: (
    input: Omit<
      MandiPurchase,
      'id' | 'totalPurchaseCost' | 'usableQtyKg' | 'actualCostPerUsableKg' | 'recordedBy' | 'createdAt'
    > & { id?: string }
  ) => boolean;
  saveProduct: (input: Omit<Product, 'id' | 'updatedAt'> & { id?: string }) => boolean;
  saveCategory: (input: Omit<Category, 'id'> & { id?: string }) => boolean;
  removeCategory: (categoryId: string) => boolean;
  updateRole: (targetUserId: string, role: UserRole, permissions?: Permission[]) => boolean;
  addStaff: (input: { name: string; phone: string; email: string; role: UserRole }) => boolean;
  setUserActive: (targetUserId: string, isActive: boolean) => boolean;
  saveSettings: (patch: Partial<AppSettings>) => boolean;
  logExpense: (expense: Omit<AppExpense, 'id'>) => boolean;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (scope: 'ADMIN' | string) => void;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && parsed.schemaVersion === 1 && Array.isArray(parsed.products)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to fresh seed data
  }
  return createSeedState();
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota safeguard (e.g. very large screenshot data URLs)
    }
  }, [state]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, tone: ToastItem['tone'] = 'info') => {
      const id = uid('toast');
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      window.setTimeout(() => dismissToast(id), 3600);
    },
    [dismissToast]
  );

  // Synchronous wrapper against current state for immediate toast feedback
  const exec = useCallback(
    (fn: (s: AppState) => engine.EngineResult, successMsg?: string): { ok: boolean; createdId?: string } => {
      const res = fn(state);
      if (!res.ok) {
        notify(res.error || 'Action could not be completed.', 'error');
        return { ok: false };
      }
      setState(res.state);
      if (successMsg) notify(successMsg, 'success');
      return { ok: true, createdId: res.createdId };
    },
    [state, notify]
  );

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) ?? null,
    [state.users, state.currentUserId]
  );

  const loginAsExisting = useCallback(
    (userId: string) => {
      const u = state.users.find((x) => x.id === userId);
      if (!u) return;
      if (!u.isActive) {
        notify('This account has been deactivated. Contact the society admin.', 'error');
        return;
      }
      setState((prev) => ({ ...prev, currentUserId: u.id, cart: [] }));
      notify(`Welcome back, ${u.name}!`, 'success');
    },
    [state.users, notify]
  );

  const loginWithGoogleMock = useCallback(
    (email: string, name: string) => {
      const cleanEmail = email.trim().toLowerCase();
      const existing = state.users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (existing) {
        if (!existing.isActive) {
          notify('This account is deactivated.', 'error');
          return { isNew: false, user: existing };
        }
        setState((prev) => ({ ...prev, currentUserId: existing.id }));
        notify(`Signed in as ${existing.name}`, 'success');
        return { isNew: !existing.profileCompleted, user: existing };
      }
      const nowIso = new Date().toISOString();
      const user: UserProfile = {
        id: uid('u_cust'),
        name: name.trim() || cleanEmail.split('@')[0],
        phone: '+91 ',
        email: cleanEmail,
        role: 'customer',
        permissions: [],
        society: state.settings.societies[0] || '',
        flatNumber: '',
        address: '',
        deliveryInstructions: '',
        walletBalance: 0,
        profileCompleted: false,
        isActive: true,
        authProvider: 'google',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setState((prev) => ({ ...prev, users: [...prev.users, user], currentUserId: user.id }));
      return { isNew: true, user };
    },
    [state.users, state.settings.societies, notify]
  );

  const loginWithPhoneOtpMock = useCallback(
    (rawPhone: string) => {
      const digits = rawPhone.replace(/\D/g, '').slice(-10);
      const formatted = `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
      const existing = state.users.find((u) => u.phone.replace(/\D/g, '').slice(-10) === digits);
      if (existing) {
        if (!existing.isActive) {
          notify('This account is deactivated.', 'error');
          return { isNew: false, user: existing };
        }
        setState((prev) => ({ ...prev, currentUserId: existing.id }));
        notify(`Signed in as ${existing.name}`, 'success');
        return { isNew: !existing.profileCompleted, user: existing };
      }
      const nowIso = new Date().toISOString();
      const user: UserProfile = {
        id: uid('u_cust'),
        name: '',
        phone: formatted,
        email: '',
        role: 'customer',
        permissions: [],
        society: state.settings.societies[0] || '',
        flatNumber: '',
        address: '',
        deliveryInstructions: '',
        walletBalance: 0,
        profileCompleted: false,
        isActive: true,
        authProvider: 'phone',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setState((prev) => ({ ...prev, users: [...prev.users, user], currentUserId: user.id }));
      return { isNew: true, user };
    },
    [state.users, state.settings.societies, notify]
  );

  const logout = useCallback(() => {
    setState((prev) => ({ ...prev, currentUserId: null, cart: [] }));
    notify('You have been logged out safely.', 'info');
  }, [notify]);

  const saveCustomerProfile = useCallback(
    (patch: {
      name: string;
      phone: string;
      email: string;
      society: string;
      flatNumber: string;
      address: string;
      deliveryInstructions: string;
      completeProfile?: boolean;
    }) => {
      if (!currentUser) return false;
      if (!patch.name.trim() || !patch.flatNumber.trim() || !patch.society.trim() || !patch.address.trim()) {
        notify('Please fill in your name, society, flat number, and delivery address.', 'error');
        return false;
      }
      const normalizedPhone = patch.phone.trim().startsWith('+91')
        ? patch.phone.trim()
        : `+91 ${patch.phone.trim()}`;
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                name: patch.name.trim(),
                phone: normalizedPhone,
                email: patch.email.trim(),
                society: patch.society.trim(),
                flatNumber: patch.flatNumber.trim(),
                address: patch.address.trim(),
                deliveryInstructions: patch.deliveryInstructions.trim(),
                profileCompleted: patch.completeProfile ?? true,
                updatedAt: new Date().toISOString(),
              }
            : u
        ),
      }));
      notify('Profile saved successfully.', 'success');
      return true;
    },
    [currentUser, notify]
  );

  const addToCart = useCallback(
    (productId: string, weightGrams: number) => {
      const p = state.products.find((x) => x.id === productId);
      if (!p || p.availability === 'out_of_stock') {
        notify('This vegetable is currently out of stock.', 'error');
        return;
      }
      setState((prev) => {
        const exists = prev.cart.find((c) => c.productId === productId);
        return {
          ...prev,
          cart: exists
            ? prev.cart.map((c) =>
                c.productId === productId
                  ? { ...c, weightGrams: c.weightGrams + weightGrams }
                  : c
              )
            : [...prev.cart, { productId, weightGrams }],
        };
      });
      notify(`Added ${p.name} to cart`, 'success');
    },
    [state.products, notify]
  );

  const updateCartWeight = useCallback((productId: string, weightGrams: number) => {
    setState((prev) => ({
      ...prev,
      cart:
        weightGrams <= 0
          ? prev.cart.filter((c) => c.productId !== productId)
          : prev.cart.map((c) => (c.productId === productId ? { ...c, weightGrams } : c)),
    }));
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.filter((c) => c.productId !== productId),
    }));
  }, []);

  const clearCart = useCallback(() => {
    setState((prev) => ({ ...prev, cart: [] }));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback((scope: 'ADMIN' | string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.targetUserId === scope ? { ...n, read: true } : n
      ),
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState(createSeedState());
    notify('Demo data reset to fresh defaults.', 'info');
  }, [notify]);

  const value: AppContextValue = {
    state,
    currentUser,
    toasts,
    dismissToast,
    notify,
    loginAsExisting,
    loginWithGoogleMock,
    loginWithPhoneOtpMock,
    logout,
    saveCustomerProfile,
    addToCart,
    updateCartWeight,
    removeFromCart,
    clearCart,
    placeOrder: (overrides) => {
      if (!currentUser) return { ok: false };
      const r = exec(
        (s) => engine.placeOrderFromCart(s, currentUser.id, overrides),
        'Order placed! Amount paid from your Green Basket wallet.'
      );
      return { ok: r.ok, orderId: r.createdId };
    },
    requestTopUp: (amount, utr, screenshotUrl) => {
      if (!currentUser) return false;
      return exec(
        (s) => engine.submitTopUpRequest(s, currentUser.id, { amount, utr, screenshotUrl }),
        'Top-up request submitted. Awaiting bank verification by admin.'
      ).ok;
    },
    approveTopUp: (id) =>
      exec((s) => engine.approveTopUpRequest(s, id), 'Top-up verified and credited to wallet.').ok,
    rejectTopUp: (id, reason) =>
      exec((s) => engine.rejectTopUpRequest(s, id, reason), 'Top-up request rejected.').ok,
    setOrderStatus: (id, status, reason) =>
      exec(
        (s) => engine.updateOrderStatus(s, id, status, { reason }),
        `Order updated to ${status}.`
      ).ok,
    assignRider: (orderId, riderId) =>
      exec((s) => engine.assignRiderToOrder(s, orderId, riderId), 'Delivery staff assigned.').ok,
    setItemPacked: (orderId, productId, packed, note) =>
      exec((s) => engine.toggleOrderItemPacked(s, orderId, productId, packed, note)).ok,
    saveFinalBill: (orderId, weights) =>
      exec(
        (s) => engine.saveActualFinalBill(s, orderId, weights),
        'Actual final bill saved and difference calculated.'
      ).ok,
    refundFinalBillDifference: (orderId) =>
      exec(
        (s) => engine.processFinalBillRefund(s, orderId),
        'Refund credited to customer wallet.'
      ).ok,
    payAdditionalViaWallet: (orderId) => {
      if (!currentUser) return false;
      return exec(
        (s) => engine.approveAdditionalPaymentWallet(s, orderId, currentUser.id),
        'Additional difference paid from your wallet.'
      ).ok;
    },
    selectCashForDifference: (orderId) => {
      if (!currentUser) return false;
      return exec(
        (s) => engine.chooseCashForAdditionalDifference(s, orderId, currentUser.id),
        'Cash option confirmed for the additional difference only.'
      ).ok;
    },
    confirmCashCollected: (orderId) =>
      exec(
        (s) => engine.confirmAdditionalCashCollected(s, orderId),
        'Additional cash collection confirmed and dues cleared.'
      ).ok,
    savePurchase: (input) =>
      exec((s) => engine.saveMandiPurchase(s, input), 'Mandi purchase saved.').ok,
    saveProduct: (input) =>
      exec((s) => engine.upsertProduct(s, input), 'Vegetable catalogue updated.').ok,
    saveCategory: (input) =>
      exec((s) => engine.upsertCategory(s, input), 'Category saved.').ok,
    removeCategory: (categoryId) =>
      exec((s) => engine.deleteCategory(s, categoryId), 'Category removed.').ok,
    updateRole: (targetUserId, role, permissions) =>
      exec(
        (s) => engine.updateUserRoleAndPermissions(s, targetUserId, role, permissions),
        'Role & permissions updated.'
      ).ok,
    addStaff: (input) =>
      exec((s) => engine.createStaffAccount(s, input), 'Staff account created.').ok,
    setUserActive: (targetUserId, isActive) =>
      exec(
        (s) => engine.toggleUserActive(s, targetUserId, isActive),
        isActive ? 'Account reactivated.' : 'Account deactivated.'
      ).ok,
    saveSettings: (patch) =>
      exec((s) => engine.updateSettings(s, patch), 'App settings saved.').ok,
    logExpense: (expense) =>
      exec((s) => engine.addExpense(s, expense), 'Expense recorded.').ok,
    markNotificationRead,
    markAllNotificationsRead,
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
