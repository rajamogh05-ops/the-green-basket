import type { Permission, UserProfile, UserRole } from '../types';

export const ROLE_LABELS: Record<UserRole, string> = {
  superadmin: 'Superadmin (Owner)',
  admin: 'Admin',
  order_manager: 'Order Manager',
  finance_manager: 'Finance Manager',
  inventory_manager: 'Inventory Manager',
  delivery_staff: 'Delivery Staff (Rider)',
  customer: 'Customer',
};

export const ALL_PERMISSIONS: { key: Permission; label: string; group: string }[] = [
  { key: 'view_admin', label: 'Access Admin Dashboard', group: 'Core' },
  { key: 'manage_orders', label: 'Manage Orders & Status', group: 'Orders' },
  { key: 'manage_final_bill', label: 'Enter Actual Final Bill', group: 'Orders' },
  { key: 'manage_packing', label: 'Manage Packing Lists', group: 'Operations' },
  { key: 'manage_deliveries', label: 'Manage Deliveries', group: 'Operations' },
  { key: 'collect_cash_dues', label: 'Confirm Additional Cash Dues', group: 'Finance' },
  { key: 'manage_wallet', label: 'View Wallet & Ledger', group: 'Finance' },
  { key: 'approve_topups', label: 'Verify & Approve Top-Ups', group: 'Finance' },
  { key: 'issue_refunds', label: 'Process Authorised Refunds', group: 'Finance' },
  { key: 'manage_catalog', label: 'Edit Vegetables & Categories', group: 'Inventory' },
  { key: 'manage_purchases', label: 'Record Mandi Purchases', group: 'Inventory' },
  { key: 'view_mandi_calc', label: 'Use Smart Mandi Calculator', group: 'Inventory' },
  { key: 'manage_customers', label: 'Manage Customers', group: 'People' },
  { key: 'manage_staff', label: 'Manage Staff Accounts', group: 'People' },
  { key: 'manage_admins', label: 'Promote / Revoke Admins', group: 'People' },
  { key: 'view_reports', label: 'View Business Reports', group: 'Insights' },
  { key: 'manage_settings', label: 'Edit App & UPI Settings', group: 'Core' },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  superadmin: ALL_PERMISSIONS.map((p) => p.key),
  admin: [
    'view_admin',
    'manage_orders',
    'manage_final_bill',
    'manage_wallet',
    'approve_topups',
    'issue_refunds',
    'collect_cash_dues',
    'manage_catalog',
    'manage_purchases',
    'view_mandi_calc',
    'manage_packing',
    'manage_deliveries',
    'manage_customers',
    'view_reports',
  ],
  order_manager: [
    'view_admin',
    'manage_orders',
    'manage_final_bill',
    'manage_packing',
    'manage_deliveries',
    'view_mandi_calc',
  ],
  finance_manager: [
    'view_admin',
    'manage_wallet',
    'approve_topups',
    'issue_refunds',
    'collect_cash_dues',
    'view_reports',
  ],
  inventory_manager: [
    'view_admin',
    'manage_catalog',
    'manage_purchases',
    'view_mandi_calc',
    'manage_packing',
  ],
  delivery_staff: ['manage_deliveries', 'collect_cash_dues'],
  customer: [],
};

export function hasPermission(user: UserProfile | null | undefined, perm: Permission): boolean {
  if (!user || !user.isActive) return false;
  if (user.role === 'superadmin') return true;
  if (user.role === 'customer') return false;
  return user.permissions.includes(perm);
}

export function canAccessAdmin(user: UserProfile | null | undefined): boolean {
  return hasPermission(user, 'view_admin');
}

export function isRider(user: UserProfile | null | undefined): boolean {
  return Boolean(user && user.isActive && user.role === 'delivery_staff');
}
