import React from 'react';
import type { AdjustmentStatus, OrderStatus, PaymentStatus, TopUpStatus } from '../types';

export const OrderStatusBadge: React.FC<{ status: OrderStatus }> = ({ status }) => {
  const cls =
    status === 'Delivered'
      ? 'pill-green'
      : status === 'Cancelled'
        ? 'pill-red'
        : status === 'Out for Delivery' || status === 'Packed'
          ? 'pill-blue'
          : status === 'Placed'
            ? 'pill-amber'
            : 'pill-green';
  return <span className={`pill ${cls}`}>{status}</span>;
};

export const PaymentStatusBadge: React.FC<{ status: PaymentStatus }> = ({ status }) => {
  const cls =
    status === 'Settled' || status === 'Paid (Wallet)'
      ? 'pill-green'
      : status === 'Additional Due' || status === 'Cash Pending' || status === 'Refund Pending'
        ? 'pill-amber'
        : status === 'Cancelled & Refunded' || status === 'Refunded'
          ? 'pill-neutral'
          : 'pill-neutral';
  return <span className={`pill ${cls}`}>{status}</span>;
};

export const AdjustmentStatusBadge: React.FC<{ status: AdjustmentStatus }> = ({ status }) => {
  const cls =
    status === 'Completed' ||
    status === 'Refunded' ||
    status === 'Wallet Payment Approved' ||
    status === 'Cash Collected'
      ? 'pill-green'
      : status === 'Pending Customer Approval' || status === 'Cash Collection Pending'
        ? 'pill-amber'
        : 'pill-neutral';
  return <span className={`pill ${cls}`}>{status}</span>;
};

export const TopUpStatusBadge: React.FC<{ status: TopUpStatus }> = ({ status }) => {
  const cls =
    status === 'Approved' ? 'pill-green' : status === 'Rejected' ? 'pill-red' : 'pill-amber';
  return <span className={`pill ${cls}`}>{status}</span>;
};
