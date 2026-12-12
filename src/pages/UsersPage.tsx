import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Plus, Shield, KeyRound, Users, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../services/api';
import { Avatar } from '../components/ui/Avatar';
import { StatusIndicator } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { TableSkeleton } from '../components/ui/TableSkeleton';
import { formatDateShort } from '../utils/formatters';
import type { EmployeeSummary, SystemUserAccount, UserRole } from '../types';

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<SystemUserAccount[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    email: '',
    password: '',
    role: 'EMPLOYEE' as UserRole,
    employee_id: '',
  });

  const [resetTarget, setResetTarget] = useState<SystemUserAccount | null>(null);
  const [resetPassword, setResetPassword] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, eRes] = await Promise.all([
        api.get<{ data: SystemUserAccount[] }>('/users'),
        api.get<{ data: EmployeeSummary[] }>('/employees?limit=100'),
      ]);
      setUsers(uRes.data.data);
      setEmployees(eRes.data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const roleStats = useMemo(() => {
    const activeCount = users.filter((u) => u.is_active).length;
    const adminHrCount = users.filter((u) => u.role === 'ADMIN' || u.role === 'HR').length;
    return { activeCount, adminHrCount };
  }, [users]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/users', {
        ...createForm,
        employee_id: createForm.employee_id ? Number(createForm.employee_id) : null,
      });
      showToast('User account created.');
      setCreateOpen(false);
      setCreateForm({ email: '', password: '', role: 'EMPLOYEE', employee_id: '' });
      await loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleRoleChange = async (userId: number, role: UserRole) => {
    try {
      await api.patch(`/users/${userId}`, { role });
      showToast('Updated user role.');
      await loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleToggleActive = async (acc: SystemUserAccount) => {
    try {
      await api.patch(`/users/${acc.id}`, { is_active: !acc.is_active });
      showToast(acc.is_active ? 'Account deactivated.' : 'Account activated.');
      await loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || resetPassword.trim().length < 8) {
      showToast('Password must be at least 8 characters.', 'error');
      return;
    }
    try {
      await api.patch(`/users/${resetTarget.id}`, { newPassword: resetPassword.trim() });
      showToast(`Password updated for ${resetTarget.email}.`);
      setResetTarget(null);
      setResetPassword('');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">User Accounts & Access Control</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage authentication accounts, assign RBAC roles, and enforce workspace access policies.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-4 py-2.5 text-sm font-medium hover:from-indigo-500 hover:to-violet-500 shadow-sm shadow-indigo-600/20 whitespace-nowrap transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Provision Account</span>
        </button>
      </div>

      {/* RBAC Overview Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            label: 'Total Accounts',
            value: users.length,
            Icon: Users,
            tint: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400',
          },
          {
            label: 'Active Credentials',
            value: roleStats.activeCount,
            Icon: UserCheck,
            tint: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400',
          },
          {
            label: 'Privileged (Admin / HR)',
            value: roleStats.adminHrCount,
            Icon: ShieldCheck,
            tint: 'bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400',
          },
        ].map((item, idx) => {
          const Icon = item.Icon;
          return (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.05 }}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
                <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">{item.value}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.tint}`}>
                <Icon className="w-5 h-5" />
              </div>
            </motion.div>
          );
        })}
      </section>

      {loading ? (
        <TableSkeleton rows={5} cols={6} />
      ) : (
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">User / Linked Employee</th>
                  <th className="py-3.5 px-4">Email</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Last Login</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {users.map((acc) => (
                  <tr key={acc.id} className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar src={acc.avatar_url} name={acc.full_name || acc.email} size="sm" />
                        <div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{acc.full_name || 'System Account'}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-mono">{acc.employee_code || 'Unlinked'}</span> · {acc.department_name || '—'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-300">{acc.email}</td>
                    <td className="py-3.5 px-4">
                      <select
                        value={acc.role}
                        disabled={acc.id === currentUser?.id}
                        onChange={(e) => handleRoleChange(acc.id, e.target.value as UserRole)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs font-semibold disabled:opacity-60"
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="HR">HR</option>
                        <option value="EMPLOYEE">EMPLOYEE</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusIndicator status={acc.is_active ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {acc.last_login_at ? formatDateShort(acc.last_login_at) : 'Never'}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => { setResetPassword(''); setResetTarget(acc); }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          <KeyRound className="w-3 h-3 text-indigo-500" />
                          <span>Reset Password</span>
                        </button>
                        {acc.id !== currentUser?.id && (
                          <button
                            type="button"
                            onClick={() => handleToggleActive(acc)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                          >
                            {acc.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Provision User Account" maxWidthClass="max-w-md">
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Link to Employee (optional)</label>
            <select
              value={createForm.employee_id}
              onChange={(e) => {
                const emp = employees.find((item) => String(item.id) === e.target.value);
                setCreateForm({
                  ...createForm,
                  employee_id: e.target.value,
                  email: emp ? emp.email : createForm.email,
                });
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
            >
              <option value="">No linked employee</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.full_name} ({e.employee_code})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Login Email *</label>
            <input
              type="email"
              required
              value={createForm.email}
              onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Role *</label>
            <select
              value={createForm.role}
              onChange={(e) => setCreateForm({ ...createForm, role: e.target.value as UserRole })}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
            >
              <option value="EMPLOYEE">Employee</option>
              <option value="HR">HR</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Initial Password (min 8 characters) *</label>
            <input
              type="password"
              required
              minLength={8}
              value={createForm.password}
              onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium hover:from-indigo-500 hover:to-violet-500">
              <Shield className="w-3.5 h-3.5" />
              <span>Create Account</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title="Reset Account Password"
        subtitle={resetTarget?.email}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handlePasswordReset} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">New Password (min 8 characters) *</label>
            <input
              type="password"
              required
              minLength={8}
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setResetTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium hover:from-indigo-500 hover:to-violet-500">Update Password</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
