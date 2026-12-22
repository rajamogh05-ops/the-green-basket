import type {
  AppExpense,
  AppNotification,
  AppSettings,
  AppState,
  AuditLog,
  Category,
  MandiPurchase,
  Order,
  OrderItem,
  OrderStatus,
  Permission,
  Product,
  TopUpRequest,
  UserProfile,
  UserRole,
  WalletTransaction,
  WalletTxType,
} from '../types';
import { calcLinePrice, roundMoney, uid } from '../utils/format';
import { DEFAULT_ROLE_PERMISSIONS, hasPermission } from '../utils/rbac';

export interface EngineResult {
  ok: boolean;
  error?: string;
  state: AppState;
  createdId?: string;
}

function fail(state: AppState, error: string): EngineResult {
  return { ok: false, error, state };
}

function pushNotification(
  list: AppNotification[],
  n: Omit<AppNotification, 'id' | 'read' | 'createdAt'>
): AppNotification[] {
  return [
    {
      ...n,
      id: uid('n'),
      read: false,
      createdAt: new Date().toISOString(),
    },
    ...list,
  ].slice(0, 120);
}

function pushAudit(
  list: AuditLog[],
  actor: UserProfile,
  action: string,
  details: string
): AuditLog[] {
  return [
    {
      id: uid('log'),
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      details,
      createdAt: new Date().toISOString(),
    },
    ...list,
  ].slice(0, 200);
}

function applyWalletMutation(
  state: AppState,
  params: {
    userId: string;
    type: WalletTxType;
    direction: 'credit' | 'debit';
    amount: number;
    referenceId: string;
    idempotencyKey: string;
    description: string;
    actor: UserProfile;
  }
): { ok: true; state: AppState; tx: WalletTransaction } | { ok: false; error: string } {
  const amt = roundMoney(params.amount);
  if (amt <= 0 || !Number.isFinite(amt)) {
    return { ok: false, error: 'Transaction amount must be greater than ₹0.' };
  }

  // Strict idempotency guard: prevent any duplicate credit, debit, or refund
  const existing = state.walletTransactions.find(
    (t) => t.idempotencyKey === params.idempotencyKey
  );
  if (existing) {
    return { ok: false, error: 'Duplicate transaction blocked: already processed.' };
  }

  const user = state.users.find((u) => u.id === params.userId);
  if (!user) return { ok: false, error: 'Customer account not found.' };

  const balanceBefore = roundMoney(user.walletBalance);
  const balanceAfter =
    params.direction === 'credit'
      ? roundMoney(balanceBefore + amt)
      : roundMoney(balanceBefore - amt);

  // Never allow negative wallet balances
  if (balanceAfter < 0) {
    return {
      ok: false,
      error: `Insufficient wallet balance. Available ₹${balanceBefore.toFixed(2)}, required ₹${amt.toFixed(2)}.`,
    };
  }

  const tx: WalletTransaction = {
    id: uid('tx'),
    userId: user.id,
    userName: user.name,
    type: params.type,
    amount: amt,
    direction: params.direction,
    balanceBefore,
    balanceAfter,
    referenceId: params.referenceId,
    idempotencyKey: params.idempotencyKey,
    description: params.description,
    performedBy: params.actor.id,
    performedByName: params.actor.name,
    createdAt: new Date().toISOString(),
  };

  return {
    ok: true,
    tx,
    state: {
      ...state,
      users: state.users.map((u) =>
        u.id === user.id
          ? { ...u, walletBalance: balanceAfter, updatedAt: tx.createdAt }
          : u
      ),
      walletTransactions: [tx, ...state.walletTransactions],
    },
  };
}

function getActor(state: AppState, actorId?: string): UserProfile | undefined {
  const id = actorId ?? state.currentUserId;
  return state.users.find((u) => u.id === id);
}

// ---------------------------------------------------------------------------
// 1. CHECKOUT & ORDER PLACEMENT (Strictly Wallet Prepaid — No COD!)
// ---------------------------------------------------------------------------
export function placeOrderFromCart(
  state: AppState,
  customerId: string,
  deliveryOverrides?: {
    society?: string;
    flatNumber?: string;
    address?: string;
    deliveryInstructions?: string;
  }
): EngineResult {
  const customer = state.users.find((u) => u.id === customerId);
  if (!customer || !customer.isActive) return fail(state, 'Please sign in to place an order.');
  if (!customer.profileCompleted) return fail(state, 'Please complete your residential profile first.');
  if (state.cart.length === 0) return fail(state, 'Your shopping cart is empty.');

  const items: OrderItem[] = [];
  for (const ci of state.cart) {
    const product = state.products.find((p) => p.id === ci.productId);
    if (!product) return fail(state, 'One of the vegetables in your cart is no longer available.');
    if (product.availability === 'out_of_stock') {
      return fail(state, `${product.name} is currently out of stock. Please remove it from your cart.`);
    }
    if (ci.weightGrams <= 0) return fail(state, `Invalid quantity for ${product.name}.`);
    items.push({
      productId: product.id,
      name: product.name,
      hindiName: product.hindiName,
      orderedWeightGrams: Math.round(ci.weightGrams),
      // Snapshot current price — changing catalogue price later NEVER alters this order!
      unitPricePerKg: product.pricePerKg,
      estimatedLineTotal: calcLinePrice(product.pricePerKg, Math.round(ci.weightGrams)),
      packed: false,
    });
  }

  const estimatedBill = roundMoney(items.reduce((sum, i) => sum + i.estimatedLineTotal, 0));
  if (estimatedBill <= 0) return fail(state, 'Order total must be greater than ₹0.');

  const orderId = uid('ord');
  const nextNum =
    1001 +
    state.orders.reduce((max, o) => {
      const m = parseInt(o.orderNumber.replace(/\D/g, ''), 10);
      return Number.isFinite(m) ? Math.max(max, m - 1000) : max;
    }, state.orders.length);
  const orderNumber = `GB-${nextNum}`;

  const debit = applyWalletMutation(state, {
    userId: customer.id,
    type: 'order_debit',
    direction: 'debit',
    amount: estimatedBill,
    referenceId: orderId,
    idempotencyKey: `order-debit:${orderId}`,
    description: `Order ${orderNumber} prepaid (estimated bill)`,
    actor: customer,
  });

  if (!debit.ok) return fail(state, debit.error);

  const nowIso = new Date().toISOString();
  const order: Order = {
    id: orderId,
    orderNumber,
    customerId: customer.id,
    customerName: customer.name,
    customerPhone: customer.phone,
    society: deliveryOverrides?.society || customer.society,
    flatNumber: deliveryOverrides?.flatNumber || customer.flatNumber,
    deliveryAddress: deliveryOverrides?.address || customer.address,
    deliveryInstructions:
      deliveryOverrides?.deliveryInstructions ?? customer.deliveryInstructions,
    items,
    status: 'Placed',
    paymentStatus: 'Paid (Wallet)',
    estimatedBill,
    actualFinalBill: null,
    adjustment: { status: 'Not Required', difference: 0 },
    walletDebitTxId: debit.tx.id,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  let nextState: AppState = {
    ...debit.state,
    orders: [order, ...debit.state.orders],
    cart: [],
  };

  nextState.notifications = pushNotification(nextState.notifications, {
    targetUserId: customer.id,
    title: `Order ${orderNumber} placed`,
    message: `₹${estimatedBill} deducted from your Green Basket wallet. We will notify you once confirmed.`,
    kind: 'order',
    relatedOrderId: orderId,
  });

  nextState.notifications = pushNotification(nextState.notifications, {
    targetUserId: 'ADMIN',
    title: `New order ${orderNumber} received`,
    message: `${customer.name} (${order.flatNumber}) placed a prepaid order worth ₹${estimatedBill}.`,
    kind: 'order',
    relatedOrderId: orderId,
  });

  return { ok: true, state: nextState, createdId: orderId };
}

// ---------------------------------------------------------------------------
// 2. MANUAL UPI WALLET TOP-UP WORKFLOW
// ---------------------------------------------------------------------------
export function submitTopUpRequest(
  state: AppState,
  userId: string,
  payload: { amount: number; utr: string; screenshotUrl?: string }
): EngineResult {
  const user = state.users.find((u) => u.id === userId);
  if (!user || !user.isActive) return fail(state, 'Account not found or inactive.');

  const amount = roundMoney(payload.amount);
  const utr = payload.utr.trim().toUpperCase().replace(/\s+/g, '');
  if (amount < state.settings.minTopUpAmount || amount > state.settings.maxTopUpAmount) {
    return fail(
      state,
      `Top-up amount must be between ₹${state.settings.minTopUpAmount} and ₹${state.settings.maxTopUpAmount}.`
    );
  }
  if (utr.length < 8) {
    return fail(state, 'Please enter a valid UTR / UPI reference number (at least 8 characters).');
  }

  // Prevent duplicate UTR submissions (pending or approved)
  const dup = state.topUps.find(
    (t) => t.utr === utr && (t.status === 'Pending' || t.status === 'Approved')
  );
  if (dup) {
    return fail(state, 'This UTR / reference number has already been submitted.');
  }

  const req: TopUpRequest = {
    id: uid('tu'),
    userId: user.id,
    userName: user.name,
    userPhone: user.phone,
    amount,
    utr,
    screenshotUrl: payload.screenshotUrl,
    status: 'Pending',
    createdAt: new Date().toISOString(),
  };

  let nextState: AppState = {
    ...state,
    topUps: [req, ...state.topUps],
  };

  nextState.notifications = pushNotification(nextState.notifications, {
    targetUserId: 'ADMIN',
    title: `Wallet top-up pending verification`,
    message: `${user.name} requested ₹${amount} wallet top-up (UTR ${utr}). Verify in bank app first.`,
    kind: 'wallet',
    relatedTopUpId: req.id,
  });

  return { ok: true, state: nextState, createdId: req.id };
}

export function approveTopUpRequest(
  state: AppState,
  topUpId: string,
  actorId?: string
): EngineResult {
  const actor = getActor(state, actorId);
  if (!hasPermission(actor, 'approve_topups')) {
    return fail(state, 'You are not authorised to approve wallet top-ups.');
  }
  const req = state.topUps.find((t) => t.id === topUpId);
  if (!req) return fail(state, 'Top-up request not found.');
  if (req.status !== 'Pending') {
    return fail(state, `This top-up request is already ${req.status.toLowerCase()}.`);
  }

  // Double-check no other approved top-up shares this UTR
  const dupApproved = state.topUps.find(
    (t) => t.id !== req.id && t.utr === req.utr && t.status === 'Approved'
  );
  if (dupApproved) {
    return fail(state, `UTR ${req.utr} was already approved on another request.`);
  }

  const credit = applyWalletMutation(state, {
    userId: req.userId,
    type: 'topup_credit',
    direction: 'credit',
    amount: req.amount,
    referenceId: req.id,
    idempotencyKey: `topup:${req.id}`,
    description: `Manual UPI top-up approved (UTR ${req.utr})`,
    actor: actor!,
  });
  if (!credit.ok) return fail(state, credit.error);

  const nowIso = new Date().toISOString();
  let nextState: AppState = {
    ...credit.state,
    topUps: credit.state.topUps.map((t) =>
      t.id === req.id
        ? {
            ...t,
            status: 'Approved',
            verifiedBy: actor!.id,
            verifiedByName: actor!.name,
            verifiedAt: nowIso,
            walletTxId: credit.tx.id,
          }
        : t
    ),
  };

  nextState.notifications = pushNotification(nextState.notifications, {
    targetUserId: req.userId,
    title: `₹${req.amount} added to your wallet`,
    message: `Your manual UPI top-up (UTR ${req.utr}) was verified and credited.`,
    kind: 'wallet',
    relatedTopUpId: req.id,
  });

  nextState.auditLogs = pushAudit(
    nextState.auditLogs,
    actor!,
    'TOPUP_APPROVED',
    `Verified & credited ₹${req.amount} to ${req.userName} (UTR ${req.utr})`
  );

  return { ok: true, state: nextState };
}

export function rejectTopUpRequest(
  state: AppState,
  topUpId: string,
  reason: string,
  actorId?: string
): EngineResult {
  const actor = getActor(state, actorId);
  if (!hasPermission(actor, 'approve_topups')) {
    return fail(state, 'You are not authorised to reject wallet top-ups.');
  }
  const req = state.topUps.find((t) => t.id === topUpId);
  if (!req) return fail(state, 'Top-up request not found.');
  if (req.status !== 'Pending') {
    return fail(state, `This top-up request is already ${req.status.toLowerCase()}.`);
  }
  const cleanReason = reason.trim();
  if (!cleanReason) return fail(state, 'Please provide a rejection reason.');

  const nowIso = new Date().toISOString();
  let nextState: AppState = {
    ...state,
    topUps: state.topUps.map((t) =>
      t.id === req.id
        ? {
            ...t,
            status: 'Rejected',
            rejectionReason: cleanReason,
            verifiedBy: actor!.id,
            verifiedByName: actor!.name,
            verifiedAt: nowIso,
          }
        : t
    ),
  };

  nextState.notifications = pushNotification(nextState.notifications, {
    targetUserId: req.userId,
    title: `Wallet top-up of ₹${req.amount} rejected`,
    message: `Reason: ${cleanReason} (UTR ${req.utr}). Contact support if payment was debited.`,
    kind: 'wallet',
    relatedTopUpId: req.id,
  });

  nextState.auditLogs = pushAudit(
    nextState.auditLogs,
    actor!,
    'TOPUP_REJECTED',
    `Rejected ₹${req.amount} top-up for ${req.userName} (UTR ${req.utr}): ${cleanReason}`
  );

  return { ok: true, state: nextState };
}

// ---------------------------------------------------------------------------
// 3. ORDER STATUS MANAGEMENT & SAFE CANCELLATION REFUND
// ---------------------------------------------------------------------------
export function updateOrderStatus(
  state: AppState,
  orderId: string,
  newStatus: OrderStatus,
  options?: { reason?: string; actorId?: string }
): EngineResult {
  const actor = getActor(state, options?.actorId);
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return fail(state, 'Order not found.');

  const isAssignedRider =
    actor?.role === 'delivery_staff' &&
    order.assignedRiderId === actor.id &&
    (newStatus === 'Out for Delivery' || newStatus === 'Delivered');

  if (!isAssignedRider && !hasPermission(actor, 'manage_orders')) {
    return fail(state, 'You are not authorised to update this order status.');
  }
  if (order.status === 'Cancelled') {
    return fail(state, 'Cancelled orders cannot be modified.');
  }
  if (newStatus === 'Delivered') {
    if (order.adjustment.status === 'Cash Collection Pending') {
      return fail(
        state,
        `Collect the additional cash due of ₹${order.adjustment.difference} before marking as Delivered.`
      );
    }
    if (order.adjustment.status === 'Pending Customer Approval') {
      return fail(
        state,
        'Wait for the customer to settle or choose cash for the additional final-bill difference before completing delivery.'
      );
    }
  }

  let nextState = state;
  let cancelRefundTxId = order.cancelRefundTxId;
  let paymentStatus = order.paymentStatus;
  let cancelReason = order.cancelReason;

  if (newStatus === 'Cancelled') {
    cancelReason = options?.reason?.trim() || 'Cancelled by admin';
    // Atomically refund original prepaid estimated bill ONCE
    if (!order.cancelRefundTxId) {
      const ref = applyWalletMutation(nextState, {
        userId: order.customerId,
        type: 'order_cancel_refund',
        direction: 'credit',
        amount: order.estimatedBill,
        referenceId: order.id,
        idempotencyKey: `order-cancel-refund:${order.id}`,
        description: `Full refund for cancelled order ${order.orderNumber} (${cancelReason})`,
        actor: actor!,
      });
      if (!ref.ok) return fail(state, ref.error);
      nextState = ref.state;
      cancelRefundTxId = ref.tx.id;
      paymentStatus = 'Cancelled & Refunded';
    }
  }

  const nowIso = new Date().toISOString();
  nextState = {
    ...nextState,
    orders: nextState.orders.map((o) =>
      o.id === order.id
        ? {
            ...o,
            status: newStatus,
            paymentStatus,
            cancelReason,
            cancelRefundTxId,
            updatedAt: nowIso,
          }
        : o
    ),
  };

  nextState.notifications = pushNotification(nextState.notifications, {
    targetUserId: order.customerId,
    title: `Order ${order.orderNumber}: ${newStatus}`,
    message:
      newStatus === 'Cancelled'
        ? `Your order was cancelled (${cancelReason}). ₹${order.estimatedBill} has been refunded to your wallet.`
        : `Your order status is now "${newStatus}".`,
    kind: 'order',
    relatedOrderId: order.id,
  });

  nextState.auditLogs = pushAudit(
    nextState.auditLogs,
    actor!,
    'ORDER_STATUS_UPDATED',
    `${order.orderNumber}: ${order.status} → ${newStatus}${cancelReason ? ` (${cancelReason})` : ''}`
  );

  return { ok: true, state: nextState };
}

export function assignRiderToOrder(
  state: AppState,
  orderId: string,
  riderId: string,
  actorId?: string
): EngineResult {
  const actor = getActor(state, actorId);
  if (!hasPermission(actor, 'manage_deliveries') && !hasPermission(actor, 'manage_orders')) {
    return fail(state, 'You are not authorised to assign delivery staff.');
  }
  const order = state.orders.find((o) => o.id === orderId);
  const rider = state.users.find((u) => u.id === riderId && u.role === 'delivery_staff' && u.isActive);
  if (!order || !rider) return fail(state, 'Order or active delivery staff not found.');

  let nextState: AppState = {
    ...state,
    orders: state.orders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            assignedRiderId: rider.id,
            assignedRiderName: rider.name,
            updatedAt: new Date().toISOString(),
          }
        : o
    ),
  };

  nextState.notifications = pushNotification(nextState.notifications, {
    targetUserId: rider.id,
    title: `Delivery assigned: ${order.orderNumber}`,
    message: `${order.customerName}, ${order.flatNumber}, ${order.society}.`,
    kind: 'order',
    relatedOrderId: order.id,
  });

  nextState.auditLogs = pushAudit(
    nextState.auditLogs,
    actor!,
    'RIDER_ASSIGNED',
    `Assigned ${order.orderNumber} to ${rider.name}`
  );

  return { ok: true, state: nextState };
}

export function toggleOrderItemPacked(
  state: AppState,
  orderId: string,
  productId: string,
  packed: boolean,
  note?: string,
  actorId?: string
): EngineResult {
  const actor = getActor(state, actorId);
  if (!hasPermission(actor, 'manage_packing') && !hasPermission(actor, 'manage_orders')) {
    return fail(state, 'You are not authorised to update packing lists.');
  }
  return {
    ok: true,
    state: {
      ...state,
      orders: state.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              items: o.items.map((it) =>
                it.productId === productId
                  ? { ...it, packed, missingOrNote: note !== undefined ? note : it.missingOrNote }
                  : it
              ),
              updatedAt: new Date().toISOString(),
            }
          : o
      ),
    },
  };
}

// ---------------------------------------------------------------------------
// 4. ACTUAL FINAL BILL & AUTOMATIC ADJUSTMENT (CRITICAL FEATURE)
// ---------------------------------------------------------------------------
export function saveActualFinalBill(
  state: AppState,
  orderId: string,
  actualWeightsByProductId: Record<string, number>,
  actorId?: string
): EngineResult {
  const actor = getActor(state, actorId);
  if (!hasPermission(actor, 'manage_final_bill')) {
    return fail(state, 'You are not authorised to enter the actual final bill.');
  }
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return fail(state, 'Order not found.');
  if (order.status === 'Cancelled') {
    return fail(state, 'Cannot record a final bill for a cancelled order.');
  }

  // Prevent overwriting once a financial adjustment has already been settled
  if (
    order.adjustment.status === 'Refunded' ||
    order.adjustment.status === 'Wallet Payment Approved' ||
    order.adjustment.status === 'Cash Collected' ||
    order.adjustment.status === 'Completed'
  ) {
    return fail(
      state,
      `Final bill adjustment is already ${order.adjustment.status}. It cannot be overwritten.`
    );
  }

  const updatedItems = order.items.map((it) => {
    const rawW = actualWeightsByProductId[it.productId];
    const actualW =
      rawW !== undefined && Number.isFinite(rawW) && rawW >= 0
        ? Math.round(rawW)
        : it.orderedWeightGrams;
    return {
      ...it,
      actualWeightGrams: actualW,
      actualLineTotal: calcLinePrice(it.unitPricePerKg, actualW),
      packed: true,
    };
  });

  const actualFinalBill = roundMoney(
    updatedItems.reduce((sum, i) => sum + (i.actualLineTotal ?? 0), 0)
  );
  const difference = roundMoney(actualFinalBill - order.estimatedBill);
  const nowIso = new Date().toISOString();

  let paymentStatus = order.paymentStatus;
  let adjustmentStatus: Order['adjustment']['status'] = order.adjustment.status;

  if (difference === 0) {
    paymentStatus = 'Settled';
    adjustmentStatus = 'Completed';
  } else if (difference < 0) {
    paymentStatus = 'Refund Pending';
    adjustmentStatus = 'Not Required';
  } else {
    paymentStatus = 'Additional Due';
    adjustmentStatus = 'Pending Customer Approval';
  }

  let nextState: AppState = {
    ...state,
    orders: state.orders.map((o) =>
      o.id === order.id
        ? {
            ...o,
            items: updatedItems,
            actualFinalBill,
            paymentStatus,
            adjustment: {
              ...o.adjustment,
              status: adjustmentStatus,
              difference,
              requestedAt: nowIso,
            },
            updatedAt: nowIso,
          }
        : o
    ),
  };

  if (difference > 0) {
    nextState.notifications = pushNotification(nextState.notifications, {
      targetUserId: order.customerId,
      title: `Additional ₹${difference} payment requested`,
      message: `Final packed bill for ${order.orderNumber} is ₹${actualFinalBill} (estimated ₹${order.estimatedBill}). Pay ₹${difference} from wallet or choose cash to rider.`,
      kind: 'adjustment',
      relatedOrderId: order.id,
    });
    nextState.notifications = pushNotification(nextState.notifications, {
      targetUserId: 'ADMIN',
      title: `Adjustment pending on ${order.orderNumber}`,
      message: `Customer notified to pay additional ₹${difference}.`,
      kind: 'adjustment',
      relatedOrderId: order.id,
    });
  } else if (difference < 0) {
    nextState.notifications = pushNotification(nextState.notifications, {
      targetUserId: 'ADMIN',
      title: `Refund due for ${order.orderNumber}`,
      message: `Final bill ₹${actualFinalBill} is ₹${Math.abs(difference)} lower than estimated ₹${order.estimatedBill}. Issue refund from Order Details.`,
      kind: 'adjustment',
      relatedOrderId: order.id,
    });
  }

  nextState.auditLogs = pushAudit(
    nextState.auditLogs,
    actor!,
    'FINAL_BILL_SAVED',
    `${order.orderNumber}: Estimated ₹${order.estimatedBill} → Actual ₹${actualFinalBill} (Diff ${difference >= 0 ? '+' : ''}₹${difference})`
  );

  return { ok: true, state: nextState };
}

// Scenario A: Actual bill < Estimated bill => Refund exact difference ONCE
export function processFinalBillRefund(
  state: AppState,
  orderId: string,
  actorId?: string
): EngineResult {
  const actor = getActor(state, actorId);
  if (!hasPermission(actor, 'issue_refunds')) {
    return fail(state, 'You are not authorised to process wallet refunds.');
  }
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return fail(state, 'Order not found.');
  if (order.actualFinalBill === null || order.adjustment.difference >= 0) {
    return fail(state, 'No refund is due on this order.');
  }
  if (order.adjustment.refundTxId || order.adjustment.status === 'Refunded') {
    return fail(state, 'Refund already processed for this order. Duplicate refund blocked.');
  }

  const refundAmount = roundMoney(Math.abs(order.adjustment.difference));
  const ref = applyWalletMutation(state, {
    userId: order.customerId,
    type: 'final_bill_refund',
    direction: 'credit',
    amount: refundAmount,
    referenceId: order.id,
    idempotencyKey: `bill-refund:${order.id}`,
    description: `Final bill difference refund for ${order.orderNumber}`,
    actor: actor!,
  });
  if (!ref.ok) return fail(state, ref.error);

  const nowIso = new Date().toISOString();
  let nextState: AppState = {
    ...ref.state,
    orders: ref.state.orders.map((o) =>
      o.id === order.id
        ? {
            ...o,
            paymentStatus: 'Settled',
            adjustment: {
              ...o.adjustment,
              status: 'Refunded',
              resolvedAt: nowIso,
              resolvedBy: actor!.id,
              resolvedByName: actor!.name,
              refundTxId: ref.tx.id,
            },
            updatedAt: nowIso,
          }
        : o
    ),
  };

  nextState.notifications = pushNotification(nextState.notifications, {
    targetUserId: order.customerId,
    title: `₹${refundAmount} refunded to your wallet`,
    message: `Final bill for ${order.orderNumber} was ₹${order.actualFinalBill} vs ₹${order.estimatedBill} estimated.`,
    kind: 'wallet',
    relatedOrderId: order.id,
  });

  nextState.auditLogs = pushAudit(
    nextState.auditLogs,
    actor!,
    'FINAL_BILL_REFUND',
    `Refunded ₹${refundAmount} difference on ${order.orderNumber} to ${order.customerName}`
  );

  return { ok: true, state: nextState };
}

// Scenario B Option 1: Customer approves additional wallet deduction
export function approveAdditionalPaymentWallet(
  state: AppState,
  orderId: string,
  customerId: string
): EngineResult {
  const customer = state.users.find((u) => u.id === customerId);
  const order = state.orders.find((o) => o.id === orderId);
  if (!customer || !order) return fail(state, 'Order or customer not found.');
  if (order.customerId !== customer.id) {
    return fail(state, 'You can only pay for your own order.');
  }
  if (order.adjustment.difference <= 0) {
    return fail(state, 'No additional payment is due.');
  }
  if (
    order.adjustment.walletTxId ||
    order.adjustment.status === 'Wallet Payment Approved' ||
    order.adjustment.status === 'Cash Collected' ||
    order.adjustment.status === 'Completed'
  ) {
    return fail(state, 'This additional bill difference has already been settled.');
  }
  if (order.adjustment.status !== 'Pending Customer Approval') {
    return fail(state, `Cannot pay via wallet while status is ${order.adjustment.status}.`);
  }

  const diffAmt = roundMoney(order.adjustment.difference);
  const debit = applyWalletMutation(state, {
    userId: customer.id,
    type: 'final_bill_debit',
    direction: 'debit',
    amount: diffAmt,
    referenceId: order.id,
    idempotencyKey: `bill-extra-debit:${order.id}`,
    description: `Additional final-bill difference for ${order.orderNumber}`,
    actor: customer,
  });
  if (!debit.ok) return fail(state, debit.error);

  const nowIso = new Date().toISOString();
  let nextState: AppState = {
    ...debit.state,
    orders: debit.state.orders.map((o) =>
      o.id === order.id
        ? {
            ...o,
            paymentStatus: 'Settled',
            adjustment: {
              ...o.adjustment,
              status: 'Wallet Payment Approved',
              customerChoice: 'wallet',
              resolvedAt: nowIso,
              resolvedBy: customer.id,
              resolvedByName: customer.name,
              walletTxId: debit.tx.id,
            },
            updatedAt: nowIso,
          }
        : o
    ),
  };

  nextState.notifications = pushNotification(nextState.notifications, {
    targetUserId: customer.id,
    title: `Additional payment of ₹${diffAmt} completed`,
    message: `Paid from your wallet for ${order.orderNumber}. Thank you!`,
    kind: 'wallet',
    relatedOrderId: order.id,
  });
  nextState.notifications = pushNotification(nextState.notifications, {
    targetUserId: 'ADMIN',
    title: `${order.orderNumber} difference paid via wallet`,
    message: `${customer.name} paid the additional ₹${diffAmt} from wallet.`,
    kind: 'adjustment',
    relatedOrderId: order.id,
  });

  return { ok: true, state: nextState };
}

// Scenario B Option 2: Customer chooses cash to rider ONLY for additional difference
export function chooseCashForAdditionalDifference(
  state: AppState,
  orderId: string,
  customerId: string
): EngineResult {
  const customer = state.users.find((u) => u.id === customerId);
  const order = state.orders.find((o) => o.id === orderId);
  if (!customer || !order) return fail(state, 'Order or customer not found.');
  if (order.customerId !== customer.id) {
    return fail(state, 'You can only update your own order.');
  }
  if (order.adjustment.difference <= 0) {
    return fail(state, 'No additional payment is due.');
  }
  if (order.adjustment.status !== 'Pending Customer Approval') {
    return fail(state, `Cash option is unavailable when status is ${order.adjustment.status}.`);
  }

  const nowIso = new Date().toISOString();
  let nextState: AppState = {
    ...state,
    orders: state.orders.map((o) =>
      o.id === order.id
        ? {
            ...o,
            paymentStatus: 'Cash Pending',
            adjustment: {
              ...o.adjustment,
              status: 'Cash Collection Pending',
              customerChoice: 'cash',
            },
            updatedAt: nowIso,
          }
        : o
    ),
  };

  nextState.notifications = pushNotification(nextState.notifications, {
    targetUserId: customer.id,
    title: `Cash dues pending: ₹${order.adjustment.difference}`,
    message: `Please keep ₹${order.adjustment.difference} cash ready for the rider for ${order.orderNumber}.`,
    kind: 'adjustment',
    relatedOrderId: order.id,
  });
  nextState.notifications = pushNotification(nextState.notifications, {
    targetUserId: 'ADMIN',
    title: `Cash collection pending on ${order.orderNumber}`,
    message: `${customer.name} chose cash to rider for the additional ₹${order.adjustment.difference} difference.`,
    kind: 'adjustment',
    relatedOrderId: order.id,
  });
  if (order.assignedRiderId) {
    nextState.notifications = pushNotification(nextState.notifications, {
      targetUserId: order.assignedRiderId,
      title: `Collect ₹${order.adjustment.difference} cash (${order.orderNumber})`,
      message: `Collect ONLY the additional final-bill difference from ${order.flatNumber}.`,
      kind: 'adjustment',
      relatedOrderId: order.id,
    });
  }

  return { ok: true, state: nextState };
}

export function confirmAdditionalCashCollected(
  state: AppState,
  orderId: string,
  actorId?: string
): EngineResult {
  const actor = getActor(state, actorId);
  if (!hasPermission(actor, 'collect_cash_dues')) {
    return fail(state, 'You are not authorised to confirm cash collection.');
  }
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return fail(state, 'Order not found.');

  if (
    actor?.role === 'delivery_staff' &&
    order.assignedRiderId &&
    order.assignedRiderId !== actor.id
  ) {
    return fail(state, 'Only the assigned rider or finance/admin can confirm this cash collection.');
  }
  if (order.adjustment.status === 'Cash Collected' || order.adjustment.cashCollectedAt) {
    return fail(state, 'Cash collection already confirmed. Duplicate collection blocked.');
  }
  if (order.adjustment.status !== 'Cash Collection Pending') {
    return fail(state, 'No pending cash collection on this order.');
  }

  const nowIso = new Date().toISOString();
  let nextState: AppState = {
    ...state,
    orders: state.orders.map((o) =>
      o.id === order.id
        ? {
            ...o,
            paymentStatus: 'Settled',
            adjustment: {
              ...o.adjustment,
              status: 'Cash Collected',
              resolvedAt: nowIso,
              resolvedBy: actor!.id,
              resolvedByName: actor!.name,
              cashCollectedBy: actor!.id,
              cashCollectedByName: actor!.name,
              cashCollectedAt: nowIso,
            },
            updatedAt: nowIso,
          }
        : o
    ),
  };

  nextState.notifications = pushNotification(nextState.notifications, {
    targetUserId: order.customerId,
    title: `Cash dues cleared for ${order.orderNumber}`,
    message: `₹${order.adjustment.difference} cash received by ${actor!.name}. Payment settled.`,
    kind: 'wallet',
    relatedOrderId: order.id,
  });

  nextState.auditLogs = pushAudit(
    nextState.auditLogs,
    actor!,
    'CASH_DUE_COLLECTED',
    `Confirmed ₹${order.adjustment.difference} cash collection on ${order.orderNumber} from ${order.customerName}`
  );

  return { ok: true, state: nextState };
}

// ---------------------------------------------------------------------------
// 5. SMART MANDI CALCULATOR (Aggregates Confirmed orders, excludes Cancelled)
// ---------------------------------------------------------------------------
export interface MandiCalcRow {
  productId: string;
  productName: string;
  hindiName: string;
  categoryId: string;
  totalDemandKg: number;
  wastagePercent: number;
  recommendedBuyKg: number;
  latestPurchasePricePerKg: number;
  sellingPricePerKg: number;
  expectedPurchaseCost: number;
  expectedSalesValue: number;
  expectedGrossProfit: number;
  orderCount: number;
}

export function calculateMandiDemand(
  state: AppState,
  options?: {
    includeStatuses?: OrderStatus[];
    wastageOverrides?: Record<string, number>;
    globalWastagePercent?: number;
  }
): {
  rows: MandiCalcRow[];
  totals: {
    demandKg: number;
    recommendedBuyKg: number;
    expectedPurchaseCost: number;
    expectedSalesValue: number;
    expectedGrossProfit: number;
  };
} {
  const allowedStatuses = options?.includeStatuses ?? ['Confirmed'];
  const eligibleOrders = state.orders.filter(
    (o) => allowedStatuses.includes(o.status) && o.status !== 'Cancelled'
  );

  const globalPct = options?.globalWastagePercent ?? state.settings.defaultWastagePercent;
  const map = new Map<string, { grams: number; sales: number; orders: Set<string> }>();

  for (const ord of eligibleOrders) {
    for (const item of ord.items) {
      const prev = map.get(item.productId) ?? { grams: 0, sales: 0, orders: new Set<string>() };
      prev.grams += item.orderedWeightGrams;
      prev.sales += item.estimatedLineTotal;
      prev.orders.add(ord.id);
      map.set(item.productId, prev);
    }
  }

  const rows: MandiCalcRow[] = [];
  for (const [productId, data] of map.entries()) {
    const product = state.products.find((p) => p.id === productId);
    const totalDemandKg = roundMoney(data.grams / 1000);
    const overridePct =
      options?.wastageOverrides?.[productId] ??
      state.settings.productWastageOverrides[productId] ??
      (product ? state.settings.categoryWastageOverrides[product.categoryId] : undefined) ??
      globalPct;
    const wastagePercent = Math.max(0, Math.min(50, overridePct));
    const recommendedBuyKg = roundMoney(totalDemandKg * (1 + wastagePercent / 100));

    // Latest recorded purchase price for this vegetable
    const latestPurchase = state.purchases
      .filter((p) => p.productId === productId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

    const sellingPricePerKg = product?.pricePerKg ?? roundMoney(data.sales / (totalDemandKg || 1));
    const latestPurchasePricePerKg =
      latestPurchase?.purchasePricePerKg ?? roundMoney(sellingPricePerKg * 0.72);
    const expectedPurchaseCost = roundMoney(recommendedBuyKg * latestPurchasePricePerKg);
    const expectedSalesValue = roundMoney(data.sales);
    const expectedGrossProfit = roundMoney(expectedSalesValue - expectedPurchaseCost);

    rows.push({
      productId,
      productName: product?.name ?? productId,
      hindiName: product?.hindiName ?? '',
      categoryId: product?.categoryId ?? '',
      totalDemandKg,
      wastagePercent,
      recommendedBuyKg,
      latestPurchasePricePerKg,
      sellingPricePerKg,
      expectedPurchaseCost,
      expectedSalesValue,
      expectedGrossProfit,
      orderCount: data.orders.size,
    });
  }

  rows.sort((a, b) => b.totalDemandKg - a.totalDemandKg);

  return {
    rows,
    totals: {
      demandKg: roundMoney(rows.reduce((s, r) => s + r.totalDemandKg, 0)),
      recommendedBuyKg: roundMoney(rows.reduce((s, r) => s + r.recommendedBuyKg, 0)),
      expectedPurchaseCost: roundMoney(rows.reduce((s, r) => s + r.expectedPurchaseCost, 0)),
      expectedSalesValue: roundMoney(rows.reduce((s, r) => s + r.expectedSalesValue, 0)),
      expectedGrossProfit: roundMoney(rows.reduce((s, r) => s + r.expectedGrossProfit, 0)),
    },
  };
}

// ---------------------------------------------------------------------------
// 6. CATALOGUE, PURCHASES, RBAC STAFF & SETTINGS MUTATIONS
// ---------------------------------------------------------------------------
export function saveMandiPurchase(
  state: AppState,
  input: Omit<
    MandiPurchase,
    'id' | 'totalPurchaseCost' | 'usableQtyKg' | 'actualCostPerUsableKg' | 'recordedBy' | 'createdAt'
  > & { id?: string },
  actorId?: string
): EngineResult {
  const actor = getActor(state, actorId);
  if (!hasPermission(actor, 'manage_purchases')) {
    return fail(state, 'You are not authorised to record mandi purchases.');
  }
  if (input.purchasedQtyKg <= 0 || input.purchasePricePerKg < 0) {
    return fail(state, 'Purchased quantity must be positive.');
  }
  if (input.wastageQtyKg < 0 || input.wastageQtyKg >= input.purchasedQtyKg) {
    return fail(state, 'Wastage must be less than purchased quantity.');
  }

  const totalPurchaseCost = roundMoney(input.purchasedQtyKg * input.purchasePricePerKg);
  const usableQtyKg = roundMoney(input.purchasedQtyKg - input.wastageQtyKg);
  const actualCostPerUsableKg = roundMoney(totalPurchaseCost / (usableQtyKg || 1));

  const record: MandiPurchase = {
    ...input,
    id: input.id || uid('pur'),
    totalPurchaseCost,
    usableQtyKg,
    actualCostPerUsableKg,
    recordedBy: actor!.id,
    createdAt: new Date().toISOString(),
  };

  const exists = state.purchases.some((p) => p.id === record.id);
  const purchases = exists
    ? state.purchases.map((p) => (p.id === record.id ? record : p))
    : [record, ...state.purchases];

  const auditLogs = pushAudit(
    state.auditLogs,
    actor!,
    exists ? 'MANDI_PURCHASE_UPDATED' : 'MANDI_PURCHASE_LOGGED',
    `${record.productName}: ${record.purchasedQtyKg} kg @ ₹${record.purchasePricePerKg}/kg (usable ${record.usableQtyKg} kg)`
  );

  return { ok: true, state: { ...state, purchases, auditLogs }, createdId: record.id };
}

export function upsertProduct(
  state: AppState,
  product: Omit<Product, 'id' | 'updatedAt'> & { id?: string },
  actorId?: string
): EngineResult {
  const actor = getActor(state, actorId);
  if (!hasPermission(actor, 'manage_catalog')) {
    return fail(state, 'You are not authorised to edit the vegetable catalogue.');
  }
  if (!product.name.trim() || product.pricePerKg <= 0) {
    return fail(state, 'Vegetable name and a positive selling price per kg are required.');
  }

  const rec: Product = {
    ...product,
    id: product.id || uid('p'),
    updatedAt: new Date().toISOString(),
  };
  const exists = state.products.some((p) => p.id === rec.id);
  // IMPORTANT: Existing orders are NEVER touched — they hold unitPricePerKg snapshots!
  return {
    ok: true,
    createdId: rec.id,
    state: {
      ...state,
      products: exists
        ? state.products.map((p) => (p.id === rec.id ? rec : p))
        : [rec, ...state.products],
      auditLogs: pushAudit(
        state.auditLogs,
        actor!,
        exists ? 'PRODUCT_UPDATED' : 'PRODUCT_CREATED',
        `${rec.name} (₹${rec.pricePerKg}/kg, ${rec.availability})`
      ),
    },
  };
}

export function upsertCategory(
  state: AppState,
  category: Omit<Category, 'id'> & { id?: string },
  actorId?: string
): EngineResult {
  const actor = getActor(state, actorId);
  if (!hasPermission(actor, 'manage_catalog')) {
    return fail(state, 'You are not authorised to manage categories.');
  }
  const rec: Category = { ...category, id: category.id || uid('cat') };
  const exists = state.categories.some((c) => c.id === rec.id);
  return {
    ok: true,
    state: {
      ...state,
      categories: exists
        ? state.categories.map((c) => (c.id === rec.id ? rec : c))
        : [...state.categories, rec],
    },
  };
}

export function deleteCategory(state: AppState, categoryId: string, actorId?: string): EngineResult {
  const actor = getActor(state, actorId);
  if (!hasPermission(actor, 'manage_catalog')) {
    return fail(state, 'You are not authorised to remove categories.');
  }
  const inUse = state.products.some((p) => p.categoryId === categoryId);
  if (inUse) {
    return fail(state, 'Move or delete vegetables in this category before removing it.');
  }
  return {
    ok: true,
    state: {
      ...state,
      categories: state.categories.filter((c) => c.id !== categoryId),
    },
  };
}

export function updateUserRoleAndPermissions(
  state: AppState,
  targetUserId: string,
  role: UserRole,
  permissions?: Permission[],
  actorId?: string
): EngineResult {
  const actor = getActor(state, actorId);
  if (!actor || actor.role !== 'superadmin') {
    return fail(state, 'Only the Superadmin (Owner) can assign or revoke staff and admin roles.');
  }
  const target = state.users.find((u) => u.id === targetUserId);
  if (!target) return fail(state, 'User not found.');
  if (target.id === actor.id && role !== 'superadmin') {
    return fail(state, 'You cannot downgrade your own Superadmin account.');
  }

  const resolvedPerms = permissions ?? DEFAULT_ROLE_PERMISSIONS[role];
  return {
    ok: true,
    state: {
      ...state,
      users: state.users.map((u) =>
        u.id === targetUserId
          ? { ...u, role, permissions: resolvedPerms, updatedAt: new Date().toISOString() }
          : u
      ),
      auditLogs: pushAudit(
        state.auditLogs,
        actor,
        'ROLE_UPDATED',
        `Updated ${target.name} role from ${target.role} to ${role}`
      ),
    },
  };
}

export function createStaffAccount(
  state: AppState,
  input: { name: string; phone: string; email: string; role: UserRole },
  actorId?: string
): EngineResult {
  const actor = getActor(state, actorId);
  if (!hasPermission(actor, 'manage_staff')) {
    return fail(state, 'Only authorised Superadmin can create staff accounts.');
  }
  if (!input.name.trim() || !input.phone.trim()) {
    return fail(state, 'Staff name and phone number are required.');
  }
  const id = uid('u_staff');
  const nowIso = new Date().toISOString();
  const user: UserProfile = {
    id,
    name: input.name.trim(),
    phone: input.phone.trim().startsWith('+91') ? input.phone.trim() : `+91 ${input.phone.trim()}`,
    email: input.email.trim(),
    role: input.role === 'superadmin' ? 'admin' : input.role,
    permissions: DEFAULT_ROLE_PERMISSIONS[input.role === 'superadmin' ? 'admin' : input.role],
    society: state.settings.societies[0] || 'Green Meadows Residency',
    flatNumber: 'Staff',
    address: 'Society Store Room',
    deliveryInstructions: '',
    walletBalance: 0,
    profileCompleted: true,
    isActive: true,
    authProvider: 'staff',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  return {
    ok: true,
    createdId: id,
    state: {
      ...state,
      users: [...state.users, user],
      auditLogs: pushAudit(
        state.auditLogs,
        actor!,
        'STAFF_CREATED',
        `Created ${user.role} account for ${user.name} (${user.phone})`
      ),
    },
  };
}

export function toggleUserActive(
  state: AppState,
  targetUserId: string,
  isActive: boolean,
  actorId?: string
): EngineResult {
  const actor = getActor(state, actorId);
  if (!hasPermission(actor, 'manage_customers') && !hasPermission(actor, 'manage_staff')) {
    return fail(state, 'Not authorised to modify account access.');
  }
  const target = state.users.find((u) => u.id === targetUserId);
  if (!target) return fail(state, 'User not found.');
  if (target.role === 'superadmin') return fail(state, 'Superadmin account cannot be deactivated.');
  return {
    ok: true,
    state: {
      ...state,
      users: state.users.map((u) =>
        u.id === targetUserId ? { ...u, isActive, updatedAt: new Date().toISOString() } : u
      ),
      auditLogs: pushAudit(
        state.auditLogs,
        actor!,
        isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
        `${isActive ? 'Activated' : 'Deactivated'} account for ${target.name}`
      ),
    },
  };
}

export function updateSettings(
  state: AppState,
  patch: Partial<AppSettings>,
  actorId?: string
): EngineResult {
  const actor = getActor(state, actorId);
  if (!hasPermission(actor, 'manage_settings')) {
    return fail(state, 'Only authorised Superadmin can modify app settings.');
  }
  return {
    ok: true,
    state: {
      ...state,
      settings: { ...state.settings, ...patch },
      auditLogs: pushAudit(
        state.auditLogs,
        actor!,
        'SETTINGS_UPDATED',
        `Updated business/UPI settings`
      ),
    },
  };
}

export function addExpense(
  state: AppState,
  expense: Omit<AppExpense, 'id'>,
  actorId?: string
): EngineResult {
  const actor = getActor(state, actorId);
  if (!hasPermission(actor, 'view_reports') && !hasPermission(actor, 'manage_purchases')) {
    return fail(state, 'Not authorised to add expenses.');
  }
  if (!expense.title.trim() || expense.amount <= 0) {
    return fail(state, 'Expense title and positive amount required.');
  }
  const rec: AppExpense = { ...expense, id: uid('exp') };
  return {
    ok: true,
    state: { ...state, expenses: [rec, ...state.expenses] },
  };
}

// ---------------------------------------------------------------------------
// 7. BUSINESS REPORT CALCULATIONS (Never treats wallet top-ups as revenue!)
// ---------------------------------------------------------------------------
export function computeBusinessReport(state: AppState, rangeDays: number | 'all') {
  const cutoff =
    rangeDays === 'all' ? 0 : Date.now() - rangeDays * 86400 * 1000;

  const ordersInRange = state.orders.filter(
    (o) => new Date(o.createdAt).getTime() >= cutoff
  );
  const activeOrders = ordersInRange.filter((o) => o.status !== 'Cancelled');
  const completedOrders = activeOrders.filter((o) => o.status === 'Delivered');
  const cancelledOrders = ordersInRange.filter((o) => o.status === 'Cancelled');

  // True revenue uses actualFinalBill where weighed, otherwise estimatedBill (NEVER wallet top-ups)
  const revenue = roundMoney(
    activeOrders.reduce((s, o) => s + (o.actualFinalBill ?? o.estimatedBill), 0)
  );
  const avgOrderValue =
    activeOrders.length > 0 ? roundMoney(revenue / activeOrders.length) : 0;

  const purchasesInRange = state.purchases.filter(
    (p) => new Date(p.purchaseDate).getTime() >= cutoff - 86400 * 1000
  );
  const purchaseCost = roundMoney(
    purchasesInRange.reduce((s, p) => s + p.totalPurchaseCost, 0)
  );
  const wastageValue = roundMoney(
    purchasesInRange.reduce((s, p) => s + p.wastageQtyKg * p.purchasePricePerKg, 0)
  );
  const wastageKg = roundMoney(
    purchasesInRange.reduce((s, p) => s + p.wastageQtyKg, 0)
  );

  const expensesInRange = state.expenses.filter(
    (e) => new Date(e.date).getTime() >= cutoff - 86400 * 1000
  );
  const operatingExpenses = roundMoney(
    expensesInRange.reduce((s, e) => s + e.amount, 0)
  );

  const grossProfit = roundMoney(revenue - purchaseCost);
  const netProfit = roundMoney(grossProfit - operatingExpenses);

  const txsInRange = state.walletTransactions.filter(
    (t) => new Date(t.createdAt).getTime() >= cutoff
  );
  const walletTopUps = roundMoney(
    txsInRange.filter((t) => t.type === 'topup_credit').reduce((s, t) => s + t.amount, 0)
  );
  const walletDebits = roundMoney(
    txsInRange
      .filter((t) => t.type === 'order_debit' || t.type === 'final_bill_debit')
      .reduce((s, t) => s + t.amount, 0)
  );
  const walletRefunds = roundMoney(
    txsInRange
      .filter((t) => t.type === 'final_bill_refund' || t.type === 'order_cancel_refund')
      .reduce((s, t) => s + t.amount, 0)
  );
  const outstandingCashDues = roundMoney(
    state.orders
      .filter((o) => o.adjustment.status === 'Cash Collection Pending')
      .reduce((s, o) => s + o.adjustment.difference, 0)
  );
  const outstandingWalletApprovals = roundMoney(
    state.orders
      .filter((o) => o.adjustment.status === 'Pending Customer Approval')
      .reduce((s, o) => s + o.adjustment.difference, 0)
  );

  return {
    totalOrders: ordersInRange.length,
    activeOrdersCount: activeOrders.length,
    completedOrdersCount: completedOrders.length,
    cancelledOrdersCount: cancelledOrders.length,
    revenue,
    avgOrderValue,
    purchaseCost,
    wastageKg,
    wastageValue,
    operatingExpenses,
    grossProfit,
    netProfit,
    walletTopUps,
    walletDebits,
    walletRefunds,
    outstandingCashDues,
    outstandingWalletApprovals,
  };
}
