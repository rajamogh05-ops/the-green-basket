import { describe, it, expect } from 'vitest';
import { createSeedState } from './seed';
import * as engine from './engine';
import { canAccessAdmin, hasPermission } from '../utils/rbac';

describe('The Green Basket — Financial, Order & Security Engine', () => {
  it('blocks checkout when wallet balance is insufficient (no COD, never negative)', () => {
    const s = createSeedState();
    // u_cust_4 has ₹165 wallet balance; add 5 kg tomato (₹190)
    const withCart = {
      ...s,
      cart: [{ productId: 'p_tomato', weightGrams: 5000 }],
    };
    const res = engine.placeOrderFromCart(withCart, 'u_cust_4');
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/Insufficient wallet balance/i);
    expect(res.state.users.find((u) => u.id === 'u_cust_4')!.walletBalance).toBe(165);
  });

  it('snapshots order-time price so catalogue edits never mutate existing orders', () => {
    const s = createSeedState();
    const withCart = {
      ...s,
      cart: [{ productId: 'p_tomato', weightGrams: 1000 }],
    };
    const placed = engine.placeOrderFromCart(withCart, 'u_cust_1');
    expect(placed.ok).toBe(true);
    const orderId = placed.createdId!;
    const beforePrice = placed.state.orders.find((o) => o.id === orderId)!.items[0].unitPricePerKg;

    const updated = engine.upsertProduct(
      placed.state,
      { ...placed.state.products.find((p) => p.id === 'p_tomato')!, pricePerKg: 99 },
      'u_superadmin'
    );
    expect(updated.ok).toBe(true);
    const afterPrice = updated.state.orders.find((o) => o.id === orderId)!.items[0].unitPricePerKg;
    expect(afterPrice).toBe(beforePrice);
    expect(afterPrice).toBe(38);
  });

  it('blocks duplicate UTR submissions and prevents duplicate top-up wallet credits', () => {
    const s = createSeedState();
    const dup = engine.submitTopUpRequest(s, 'u_cust_1', { amount: 500, utr: '435721093842' });
    expect(dup.ok).toBe(false);
    expect(dup.error).toMatch(/already been submitted/i);

    const approve1 = engine.approveTopUpRequest(s, 'tu_102', 'u_finance_mgr');
    expect(approve1.ok).toBe(true);
    const balAfter1 = approve1.state.users.find((u) => u.id === 'u_cust_3')!.walletBalance;
    expect(balAfter1).toBe(420 + 600);

    const approve2 = engine.approveTopUpRequest(approve1.state, 'tu_102', 'u_finance_mgr');
    expect(approve2.ok).toBe(false);
    expect(approve2.state.users.find((u) => u.id === 'u_cust_3')!.walletBalance).toBe(balAfter1);
  });

  it('Scenario A: calculates lower final bill refund and blocks duplicate refunds', () => {
    const s = createSeedState();
    // ord_1003 already has estimated ₹266, actual ₹246 => diff -₹20
    const beforeBal = s.users.find((u) => u.id === 'u_cust_3')!.walletBalance;
    const ref1 = engine.processFinalBillRefund(s, 'ord_1003', 'u_finance_mgr');
    expect(ref1.ok).toBe(true);
    expect(ref1.state.users.find((u) => u.id === 'u_cust_3')!.walletBalance).toBe(beforeBal + 20);
    expect(ref1.state.orders.find((o) => o.id === 'ord_1003')!.adjustment.status).toBe('Refunded');

    // Attempt duplicate refund
    const ref2 = engine.processFinalBillRefund(ref1.state, 'ord_1003', 'u_finance_mgr');
    expect(ref2.ok).toBe(false);
    expect(ref2.state.users.find((u) => u.id === 'u_cust_3')!.walletBalance).toBe(beforeBal + 20);
  });

  it('Scenario B Option 1: deducts ONLY additional difference from wallet once', () => {
    const s = createSeedState();
    // ord_1002 has estimated ₹288, actual ₹302 => diff +₹14
    const beforeBal = s.users.find((u) => u.id === 'u_cust_2')!.walletBalance;
    const pay1 = engine.approveAdditionalPaymentWallet(s, 'ord_1002', 'u_cust_2');
    expect(pay1.ok).toBe(true);
    expect(pay1.state.users.find((u) => u.id === 'u_cust_2')!.walletBalance).toBe(beforeBal - 14);
    expect(pay1.state.orders.find((o) => o.id === 'ord_1002')!.adjustment.status).toBe(
      'Wallet Payment Approved'
    );

    const pay2 = engine.approveAdditionalPaymentWallet(pay1.state, 'ord_1002', 'u_cust_2');
    expect(pay2.ok).toBe(false);
    expect(pay2.state.users.find((u) => u.id === 'u_cust_2')!.walletBalance).toBe(beforeBal - 14);
  });

  it('Scenario B Option 2: blocks delivery until rider confirms additional cash diff and blocks duplicate collection', () => {
    const s = createSeedState();
    // ord_1004 has Cash Collection Pending for ₹9
    const earlyDeliver = engine.updateOrderStatus(s, 'ord_1004', 'Delivered', { actorId: 'u_rider_1' });
    expect(earlyDeliver.ok).toBe(false);
    expect(earlyDeliver.error).toMatch(/additional cash due/i);

    const cash1 = engine.confirmAdditionalCashCollected(s, 'ord_1004', 'u_rider_1');
    expect(cash1.ok).toBe(true);
    expect(cash1.state.orders.find((o) => o.id === 'ord_1004')!.adjustment.status).toBe('Cash Collected');

    const cash2 = engine.confirmAdditionalCashCollected(cash1.state, 'ord_1004', 'u_rider_1');
    expect(cash2.ok).toBe(false);

    const nowDeliver = engine.updateOrderStatus(cash1.state, 'ord_1004', 'Delivered', { actorId: 'u_rider_1' });
    expect(nowDeliver.ok).toBe(true);
  });

  it('Smart Mandi Calculator aggregates confirmed orders with wastage buffer and excludes cancelled', () => {
    const s = createSeedState();
    const customState = {
      ...s,
      orders: [
        {
          ...s.orders[0],
          id: 't1',
          status: 'Confirmed' as const,
          items: [{ productId: 'p_tomato', name: 'Hybrid Tomato', hindiName: 'टमाटर', orderedWeightGrams: 20000, unitPricePerKg: 38, estimatedLineTotal: 760, packed: false }],
        },
        {
          ...s.orders[0],
          id: 't2',
          status: 'Cancelled' as const,
          items: [{ productId: 'p_tomato', name: 'Hybrid Tomato', hindiName: 'टमाटर', orderedWeightGrams: 10000, unitPricePerKg: 38, estimatedLineTotal: 380, packed: false }],
        },
      ],
    };
    const calc = engine.calculateMandiDemand(customState, {
      includeStatuses: ['Confirmed'],
      globalWastagePercent: 5,
    });
    const row = calc.rows.find((r) => r.productId === 'p_tomato')!;
    expect(row.totalDemandKg).toBe(20);
    expect(row.recommendedBuyKg).toBe(21); // 20 kg + 5% = 21 kg
  });

  it('Business reports NEVER count wallet top-ups as revenue', () => {
    const s = createSeedState();
    const repBefore = engine.computeBusinessReport(s, 'all');
    const approved = engine.approveTopUpRequest(s, 'tu_102', 'u_finance_mgr');
    expect(approved.ok).toBe(true);
    const repAfter = engine.computeBusinessReport(approved.state, 'all');
    expect(repAfter.revenue).toBe(repBefore.revenue);
    expect(repAfter.walletTopUps).toBe(repBefore.walletTopUps + 600);
  });

  it('RBAC strictly prevents customers and riders from unauthorised financial/admin actions', () => {
    const s = createSeedState();
    const cust = s.users.find((u) => u.id === 'u_cust_1')!;
    const rider = s.users.find((u) => u.id === 'u_rider_1')!;
    expect(canAccessAdmin(cust)).toBe(false);
    expect(canAccessAdmin(rider)).toBe(false);
    expect(hasPermission(rider, 'issue_refunds')).toBe(false);
    expect(hasPermission(rider, 'approve_topups')).toBe(false);

    expect(engine.approveTopUpRequest(s, 'tu_102', 'u_cust_1').ok).toBe(false);
    expect(engine.processFinalBillRefund(s, 'ord_1003', 'u_rider_1').ok).toBe(false);
    expect(engine.updateUserRoleAndPermissions(s, 'u_cust_1', 'superadmin', undefined, 'u_cust_1').ok).toBe(false);
  });

  it('Cancelling an order refunds prepaid wallet balance exactly once', () => {
    const s = createSeedState();
    const beforeBal = s.users.find((u) => u.id === 'u_cust_2')!.walletBalance;
    const est = s.orders.find((o) => o.id === 'ord_1006')!.estimatedBill;
    const cancel1 = engine.updateOrderStatus(s, 'ord_1006', 'Cancelled', {
      actorId: 'u_order_mgr',
      reason: 'Customer requested cancellation',
    });
    expect(cancel1.ok).toBe(true);
    expect(cancel1.state.users.find((u) => u.id === 'u_cust_2')!.walletBalance).toBe(beforeBal + est);

    const cancel2 = engine.updateOrderStatus(cancel1.state, 'ord_1006', 'Cancelled', {
      actorId: 'u_order_mgr',
    });
    expect(cancel2.ok).toBe(false);
    expect(cancel2.state.users.find((u) => u.id === 'u_cust_2')!.walletBalance).toBe(beforeBal + est);
  });
});
