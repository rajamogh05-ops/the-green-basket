import React, { useState } from 'react';
import { ArrowLeft, Plus, ShieldCheck, UserX, UserCheck } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import type { UserRole } from '../../types';
import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, ROLE_LABELS } from '../../utils/rbac';
import { formatDateTime } from '../../utils/format';
import { Modal } from '../../components/Modal';

export const AdminStaff: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { state, currentUser, updateRole, addStaff, setUserActive } = useApp();
  const [tab, setTab] = useState<'team' | 'matrix' | 'audit'>('team');
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('order_manager');

  const isSuper = currentUser?.role === 'superadmin';
  const staffUsers = state.users.filter((u) => u.role !== 'customer');
  const matrixRoles: UserRole[] = [
    'superadmin',
    'admin',
    'order_manager',
    'finance_manager',
    'inventory_manager',
    'delivery_staff',
  ];

  return (
    <div className="stack-md animate-in">
      <div className="page-header">
        <div className="row-gap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            <ArrowLeft size={15} /> More
          </button>
          <div>
            <h1 className="page-title">Staff, Admins & RBAC</h1>
            <p className="muted" style={{ fontSize: '0.82rem' }}>
              Protected by service-layer authorization & Firestore Security Rules
            </p>
          </div>
        </div>
        {isSuper && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
            <Plus size={15} /> Add Staff Account
          </button>
        )}
      </div>

      <div className="chip-row">
        <button type="button" className={`chip ${tab === 'team' ? 'active' : ''}`} onClick={() => setTab('team')}>
          Team ({staffUsers.length})
        </button>
        <button type="button" className={`chip ${tab === 'matrix' ? 'active' : ''}`} onClick={() => setTab('matrix')}>
          Permission Matrix
        </button>
        <button type="button" className={`chip ${tab === 'audit' ? 'active' : ''}`} onClick={() => setTab('audit')}>
          Activity Audit Log ({state.auditLogs.length})
        </button>
      </div>

      {tab === 'team' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Contact</th>
                <th>Role</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {staffUsers.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.name}</strong></td>
                  <td style={{ fontSize: '0.82rem' }}>
                    <div>{u.phone}</div>
                    <div className="muted">{u.email}</div>
                  </td>
                  <td>
                    {isSuper && u.role !== 'superadmin' ? (
                      <select
                        className="select input-sm"
                        style={{ width: 175 }}
                        value={u.role}
                        onChange={(e) => updateRole(u.id, e.target.value as UserRole)}
                      >
                        <option value="admin">Admin</option>
                        <option value="order_manager">Order Manager</option>
                        <option value="finance_manager">Finance Manager</option>
                        <option value="inventory_manager">Inventory Manager</option>
                        <option value="delivery_staff">Delivery Staff (Rider)</option>
                        <option value="customer">Revoke to Customer</option>
                      </select>
                    ) : (
                      <span className="pill pill-green">
                        <ShieldCheck size={12} /> {ROLE_LABELS[u.role]}
                      </span>
                    )}
                  </td>
                  <td>
                    <span className={`pill ${u.isActive ? 'pill-green' : 'pill-red'}`}>
                      {u.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    {isSuper && u.role !== 'superadmin' && (
                      <button
                        type="button"
                        className={u.isActive ? 'btn btn-danger-outline btn-sm' : 'btn btn-soft btn-sm'}
                        onClick={() => setUserActive(u.id, !u.isActive)}
                      >
                        {u.isActive ? <><UserX size={13} /> Deactivate</> : <><UserCheck size={13} /> Activate</>}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'matrix' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Permission</th>
                {matrixRoles.map((r) => (
                  <th key={r} style={{ textAlign: 'center' }}>{ROLE_LABELS[r].split(' ')[0]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ALL_PERMISSIONS.map((p) => (
                <tr key={p.key}>
                  <td>
                    <strong>{p.label}</strong>
                    <div className="muted" style={{ fontSize: '0.72rem' }}>{p.group}</div>
                  </td>
                  {matrixRoles.map((r) => {
                    const ok = DEFAULT_ROLE_PERMISSIONS[r].includes(p.key);
                    return (
                      <td key={r} style={{ textAlign: 'center' }}>
                        {ok ? (
                          <span className="pill pill-green">Yes</span>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'audit' && (
        <div className="card stack-sm">
          {state.auditLogs.map((log) => (
            <div key={log.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-subtle)', fontSize: '0.85rem' }}>
              <div className="row-between">
                <strong>{log.action}</strong>
                <span className="muted" style={{ fontSize: '0.74rem' }}>{formatDateTime(log.createdAt)}</span>
              </div>
              <div className="secondary">{log.details}</div>
              <div className="muted" style={{ fontSize: '0.74rem' }}>
                By {log.actorName} ({ROLE_LABELS[log.actorRole]})
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Provision Staff Account">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (addStaff({ name, phone, email, role })) {
              setName('');
              setPhone('');
              setEmail('');
              setCreateOpen(false);
            }
          }}
          className="stack-sm"
        >
          <div className="field">
            <label>Full Name *</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="field">
            <label>Mobile (+91) *</label>
            <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98200 11223" required />
          </div>
          <div className="field">
            <label>Email</label>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label>Assigned Role</label>
            <select className="select" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
              <option value="admin">Admin</option>
              <option value="order_manager">Order Manager</option>
              <option value="finance_manager">Finance Manager</option>
              <option value="inventory_manager">Inventory Manager</option>
              <option value="delivery_staff">Delivery Staff (Rider)</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary btn-block">Create Staff Account</button>
        </form>
      </Modal>
    </div>
  );
};
