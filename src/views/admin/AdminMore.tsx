import React from 'react';
import {
  BarChart3,
  Calculator,
  Carrot,
  ClipboardList,
  ReceiptIndianRupee,
  Settings,
  ShieldCheck,
  ShoppingBasket,
  Users,
} from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { hasPermission } from '../../utils/rbac';

export type MoreSub =
  | 'menu'
  | 'vegetables'
  | 'mandi'
  | 'purchases'
  | 'packing'
  | 'staff'
  | 'dues'
  | 'reports'
  | 'settings';

export const AdminMore: React.FC<{ onOpen: (sub: MoreSub) => void }> = ({ onOpen }) => {
  const { currentUser } = useApp();

  const items: {
    id: MoreSub;
    title: string;
    desc: string;
    icon: React.ReactNode;
    visible: boolean;
  }[] = [
    {
      id: 'vegetables',
      title: 'Vegetable Management',
      desc: 'Add, edit prices, manage availability & categories',
      icon: <Carrot size={20} />,
      visible: hasPermission(currentUser, 'manage_catalog'),
    },
    {
      id: 'mandi',
      title: 'Smart Mandi Calculator',
      desc: 'Aggregate confirmed demand with adjustable wastage buffer',
      icon: <Calculator size={20} />,
      visible: hasPermission(currentUser, 'view_mandi_calc'),
    },
    {
      id: 'purchases',
      title: 'Purchase Management',
      desc: 'Record actual mandi buying rates, wastage & usable cost',
      icon: <ShoppingBasket size={20} />,
      visible: hasPermission(currentUser, 'manage_purchases'),
    },
    {
      id: 'packing',
      title: 'Packing & Delivery Lists',
      desc: 'Customer-wise sorting checklists & rider assignments',
      icon: <ClipboardList size={20} />,
      visible: hasPermission(currentUser, 'manage_packing') || hasPermission(currentUser, 'manage_deliveries'),
    },
    {
      id: 'dues',
      title: 'Refunds & Cash Dues',
      desc: 'Track lower-bill refunds and rider cash differences',
      icon: <ReceiptIndianRupee size={20} />,
      visible: hasPermission(currentUser, 'issue_refunds') || hasPermission(currentUser, 'collect_cash_dues'),
    },
    {
      id: 'reports',
      title: 'Business Reports',
      desc: 'Daily/weekly/monthly sales, margins, wastage & wallet flow',
      icon: <BarChart3 size={20} />,
      visible: hasPermission(currentUser, 'view_reports'),
    },
    {
      id: 'staff',
      title: 'Staff & Admin Management',
      desc: 'Roles, permission matrix, create staff & audit activity',
      icon: <Users size={20} />,
      visible: hasPermission(currentUser, 'manage_staff') || hasPermission(currentUser, 'manage_admins'),
    },
    {
      id: 'settings',
      title: 'App & UPI Settings',
      desc: 'Business UPI ID, societies, wastage default & Firebase status',
      icon: <Settings size={20} />,
      visible: hasPermission(currentUser, 'manage_settings'),
    },
  ];

  const allowed = items.filter((i) => i.visible);

  return (
    <div className="stack-md animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">More Operations</h1>
          <p className="muted" style={{ fontSize: '0.84rem' }}>
            Tools available for your role permissions
          </p>
        </div>
        <span className="pill pill-green">
          <ShieldCheck size={13} /> Role-scoped
        </span>
      </div>

      <div className="more-grid">
        {allowed.map((it) => (
          <button key={it.id} type="button" className="more-tile" onClick={() => onOpen(it.id)}>
            <div className="more-icon">{it.icon}</div>
            <div>
              <strong>{it.title}</strong>
              <span>{it.desc}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
