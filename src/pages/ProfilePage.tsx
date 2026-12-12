import React, { useCallback, useEffect, useState } from 'react';
import { Upload, KeyRound, Save, Briefcase, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../services/api';
import { Avatar } from '../components/ui/Avatar';
import { StatusIndicator } from '../components/ui/StatusBadge';
import { formatCurrency, formatDateShort } from '../utils/formatters';
import type { EmployeeSummary } from '../types';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [employee, setEmployee] = useState<EmployeeSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const [personalForm, setPersonalForm] = useState({
    phone: '',
    address: '',
    date_of_birth: '',
    gender: 'Prefer not to say',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPassword, setSavingPassword] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ employee: EmployeeSummary | null }>('/profile');
      setEmployee(data.employee);
      if (data.employee) {
        setPersonalForm({
          phone: data.employee.phone || '',
          address: data.employee.address || '',
          date_of_birth: data.employee.date_of_birth || '',
          gender: data.employee.gender || 'Prefer not to say',
        });
      }
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSavePersonal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { data } = await api.put<{ employee: EmployeeSummary }>('/profile', personalForm);
      setEmployee(data.employee);
      await refreshUser();
      showToast('Personal contact details updated.');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file || !employee) return;
    const fd = new FormData();
    fd.append('avatar', file);
    try {
      const { data } = await api.post<{ avatar_url: string }>(`/employees/${employee.id}/avatar`, fd);
      setEmployee({ ...employee, avatar_url: data.avatar_url });
      await refreshUser();
      showToast('Profile photo updated.');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.newPassword.trim().length < 8) {
      showToast('New password must be at least 8 characters.', 'error');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }

    setSavingPassword(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      showToast('Password changed successfully.');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return <div className="h-64 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />;
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Identity Header */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-gradient-to-br from-white via-white to-indigo-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/20 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-center gap-4">
          <Avatar src={employee?.avatar_url} name={employee?.full_name || user?.email || 'User'} size="xl" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">{employee?.full_name || user?.email}</h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                <Shield className="w-3 h-3" />
                {user?.role}
              </span>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {employee ? `${employee.designation_title} · ${employee.department_name}` : 'System Administrator'}
            </p>
            <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
              <span className="font-mono">{employee?.employee_code || 'System Account'}</span>
              {employee && <StatusIndicator status={employee.status} />}
            </div>
          </div>
        </div>

        {employee && (
          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 transition-colors">
            <Upload className="w-3.5 h-3.5 text-indigo-500" />
            <span>Upload Photo</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleAvatarUpload(e.target.files?.[0])}
            />
          </label>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Editable Personal Info */}
        <div className="lg:col-span-7 space-y-6">
          {employee && (
            <>
              <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="flex items-center gap-2 mb-4">
                  <Briefcase className="w-4 h-4 text-indigo-500" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Employment Information</h3>
                </div>
                <dl className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Work Email</dt>
                    <dd className="font-medium text-slate-900 dark:text-slate-100 mt-1">{employee.email}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Joining Date</dt>
                    <dd className="font-medium text-slate-900 dark:text-slate-100 mt-1 tabular-nums">{formatDateShort(employee.joining_date)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Employment Type</dt>
                    <dd className="font-medium text-slate-900 dark:text-slate-100 mt-1">{employee.employment_type.replace('_', ' ')}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Reporting Manager</dt>
                    <dd className="font-medium text-slate-900 dark:text-slate-100 mt-1">{employee.manager_name || 'Executive Direct'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Annual Base Salary</dt>
                    <dd className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">{formatCurrency(employee.base_salary)}</dd>
                  </div>
                </dl>
              </section>

              <form onSubmit={handleSavePersonal} className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Permitted Personal Details</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Phone Number</label>
                    <input
                      type="text"
                      value={personalForm.phone}
                      onChange={(e) => setPersonalForm({ ...personalForm, phone: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Date of Birth</label>
                    <input
                      type="date"
                      value={personalForm.date_of_birth}
                      onChange={(e) => setPersonalForm({ ...personalForm, date_of_birth: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Gender</label>
                    <select
                      value={personalForm.gender}
                      onChange={(e) => setPersonalForm({ ...personalForm, gender: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                    >
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Non-binary">Non-binary</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Home Address</label>
                  <input
                    type="text"
                    value={personalForm.address}
                    onChange={(e) => setPersonalForm({ ...personalForm, address: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-4 py-2.5 text-xs font-medium hover:from-indigo-500 hover:to-violet-500 shadow-sm shadow-indigo-600/20 disabled:opacity-50 transition-all"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingProfile ? 'Saving...' : 'Save Personal Info'}</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>

        {/* Security / Change Password */}
        <div className="lg:col-span-5">
          <form onSubmit={handleChangePassword} className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-indigo-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Change Password</h3>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Current Password</label>
              <input
                type="password"
                required
                value={passwordForm.currentPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">New Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Confirm New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={passwordForm.confirmPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingPassword}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
