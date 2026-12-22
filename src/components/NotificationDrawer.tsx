import React from 'react';
import { Bell, CheckCheck, Package, Wallet, Scale, Info } from 'lucide-react';
import { Modal } from './Modal';
import { useApp } from '../store/AppContext';
import type { AppNotification } from '../types';
import { formatRelativeTime } from '../utils/format';

interface Props {
  open: boolean;
  onClose: () => void;
  scope: 'ADMIN' | string;
  onOpenOrder?: (orderId: string) => void;
  onOpenTopUp?: (topUpId: string) => void;
}

export const NotificationDrawer: React.FC<Props> = ({
  open,
  onClose,
  scope,
  onOpenOrder,
  onOpenTopUp,
}) => {
  const { state, markNotificationRead, markAllNotificationsRead } = useApp();
  const list = state.notifications.filter((n) => n.targetUserId === scope);
  const unreadCount = list.filter((n) => !n.read).length;

  const iconFor = (kind: AppNotification['kind']) => {
    if (kind === 'order') return <Package size={16} color="var(--green-700)" />;
    if (kind === 'wallet') return <Wallet size={16} color="var(--green-700)" />;
    if (kind === 'adjustment') return <Scale size={16} color="var(--amber-600)" />;
    return <Info size={16} color="var(--ink-secondary)" />;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Notifications${unreadCount > 0 ? ` (${unreadCount} new)` : ''}`}
      footer={
        unreadCount > 0 ? (
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => markAllNotificationsRead(scope)}
          >
            <CheckCheck size={16} /> Mark all read
          </button>
        ) : undefined
      }
    >
      {list.length === 0 ? (
        <div className="empty-state">
          <Bell size={32} />
          <h4>All caught up</h4>
          <p>Order, wallet, and adjustment updates will appear here.</p>
        </div>
      ) : (
        <div className="stack-sm">
          {list.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                markNotificationRead(n.id);
                if (n.relatedOrderId && onOpenOrder) {
                  onClose();
                  onOpenOrder(n.relatedOrderId);
                } else if (n.relatedTopUpId && onOpenTopUp) {
                  onClose();
                  onOpenTopUp(n.relatedTopUpId);
                }
              }}
              className="card card-tight"
              style={{
                width: '100%',
                textAlign: 'left',
                borderColor: n.read ? 'var(--border-subtle)' : 'var(--green-600)',
                background: n.read ? 'var(--bg-surface)' : 'var(--green-50)',
              }}
            >
              <div className="row-between" style={{ alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {iconFor(n.kind)}
                  <strong style={{ fontSize: '0.9rem' }}>{n.title}</strong>
                </div>
                <span className="muted" style={{ fontSize: '0.72rem', flexShrink: 0 }}>
                  {formatRelativeTime(n.createdAt)}
                </span>
              </div>
              <p className="secondary" style={{ fontSize: '0.84rem', marginTop: 4, paddingLeft: 24 }}>
                {n.message}
              </p>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
};
