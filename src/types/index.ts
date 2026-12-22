export type UserRole =
  | 'superadmin'
  | 'admin'
  | 'order_manager'
  | 'finance_manager'
  | 'inventory_manager'
  | 'delivery_staff'
  | 'customer';

export type Permission =
  | 'view_admin'
  | 'manage_orders'
  | 'manage_final_bill'
  | 'manage_wallet'
  | 'approve_topups'
  | 'issue_refunds'
  | 'collect_cash_dues'
  | 'manage_catalog'
  | 'manage_purchases'
  | 'view_mandi_calc'
  | 'manage_packing'
  | 'manage_deliveries'
  | 'manage_customers'
  | 'manage_staff'
  | 'manage_admins'
  | 'view_reports'
  | 'manage_settings';

export type OrderStatus =
  | 'Placed'
  | 'Confirmed'
  | 'Preparing'
  | 'Packed'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type PaymentStatus =
  | 'Paid (Wallet)'
  | 'Refund Pending'
  | 'Refunded'
  | 'Additional Due'
  | 'Cash Pending'
  | 'Settled'
  | 'Cancelled & Refunded';

export type AdjustmentStatus =
  | 'Not Required'
  | 'Pending Customer Approval'
  | 'Wallet Payment Approved'
  | 'Cash Collection Pending'
  | 'Cash Collected'
  | 'Refunded'
  | 'Completed';

export type TopUpStatus = 'Pending' | 'Approved' | 'Rejected';

export type WalletTxType =
  | 'topup_credit'
  | 'order_debit'
  | 'order_cancel_refund'
  | 'final_bill_refund'
  | 'final_bill_debit';

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: UserRole;
  permissions: Permission[];
  society: string;
  flatNumber: string;
  address: string;
  deliveryInstructions: string;
  walletBalance: number;
  profileCompleted: boolean;
  isActive: boolean;
  authProvider: 'google' | 'phone' | 'staff';
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Product {
  id: string;
  name: string;
  hindiName: string;
  categoryId: string;
  pricePerKg: number;
  availableWeights: number[]; // grams, e.g. [250, 500, 1000, 2000]
  allowCustomWeight: boolean;
  availability: 'in_stock' | 'low_stock' | 'out_of_stock';
  stockKg: number;
  description: string;
  imageUrl: string;
  featured: boolean;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  weightGrams: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  hindiName: string;
  orderedWeightGrams: number;
  unitPricePerKg: number; // Snapshot at order time — never mutated on catalogue change!
  estimatedLineTotal: number;
  actualWeightGrams?: number;
  actualLineTotal?: number;
  packed: boolean;
  missingOrNote?: string;
}

export interface OrderAdjustment {
  status: AdjustmentStatus;
  difference: number; // actualFinalBill - estimatedBill (negative => refund, positive => additional due)
  customerChoice?: 'wallet' | 'cash';
  requestedAt?: string;
  resolvedAt?: string;
  resolvedBy?: string;
  resolvedByName?: string;
  walletTxId?: string;
  refundTxId?: string;
  cashCollectedBy?: string;
  cashCollectedByName?: string;
  cashCollectedAt?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  society: string;
  flatNumber: string;
  deliveryAddress: string;
  deliveryInstructions: string;
  items: OrderItem[];
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  estimatedBill: number;
  actualFinalBill: number | null;
  adjustment: OrderAdjustment;
  assignedRiderId?: string;
  assignedRiderName?: string;
  walletDebitTxId: string;
  cancelReason?: string;
  cancelRefundTxId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TopUpRequest {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  amount: number;
  utr: string;
  screenshotUrl?: string;
  status: TopUpStatus;
  rejectionReason?: string;
  verifiedBy?: string;
  verifiedByName?: string;
  verifiedAt?: string;
  walletTxId?: string;
  createdAt: string;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  userName: string;
  type: WalletTxType;
  amount: number; // always positive magnitude
  direction: 'credit' | 'debit';
  balanceBefore: number;
  balanceAfter: number;
  referenceId: string; // e.g., orderId or topUpId
  idempotencyKey: string; // guarantees zero duplicate credits/debits
  description: string;
  performedBy: string;
  performedByName: string;
  createdAt: string;
}

export interface MandiPurchase {
  id: string;
  productId: string;
  productName: string;
  purchasePricePerKg: number;
  purchasedQtyKg: number;
  totalPurchaseCost: number;
  wastageQtyKg: number;
  usableQtyKg: number;
  actualCostPerUsableKg: number;
  sellingPricePerKg: number;
  unit: 'kg' | 'bunch' | 'piece';
  purchaseDate: string; // YYYY-MM-DD
  supplier?: string;
  notes?: string;
  recordedBy: string;
  createdAt: string;
}

export interface AppExpense {
  id: string;
  title: string;
  category: 'Transport' | 'Packaging' | 'Staff' | 'Misc';
  amount: number;
  date: string;
}

export interface AppNotification {
  id: string;
  targetUserId: string | 'ADMIN';
  title: string;
  message: string;
  kind: 'order' | 'wallet' | 'adjustment' | 'system';
  relatedOrderId?: string;
  relatedTopUpId?: string;
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  details: string;
  createdAt: string;
}

export interface AppSettings {
  businessName: string;
  upiId: string;
  upiPayeeName: string;
  defaultWastagePercent: number;
  deliverySlotText: string;
  supportPhone: string;
  societies: string[];
  minTopUpAmount: number;
  maxTopUpAmount: number;
  categoryWastageOverrides: Record<string, number>;
  productWastageOverrides: Record<string, number>;
}

export interface AppState {
  currentUserId: string | null;
  users: UserProfile[];
  categories: Category[];
  products: Product[];
  orders: Order[];
  topUps: TopUpRequest[];
  walletTransactions: WalletTransaction[];
  purchases: MandiPurchase[];
  expenses: AppExpense[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
  cart: CartItem[];
  settings: AppSettings;
  schemaVersion: number;
}
