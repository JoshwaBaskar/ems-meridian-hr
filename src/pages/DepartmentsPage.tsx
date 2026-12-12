import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Building2, Plus, Pencil, Trash2, Users, Briefcase, DollarSign, Layers } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../services/api';
import { Modal } from '../components/ui/Modal';
import { Avatar } from '../components/ui/Avatar';
import { StatusIndicator } from '../components/ui/StatusBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { formatCurrency } from '../utils/formatters';
import type { Department, Designation, EmployeeSummary } from '../types';

export function DepartmentsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canManage = user?.role === 'ADMIN' || user?.role === 'HR';
  const canDelete = user?.role === 'ADMIN';

  const [tab, setTab] = useState<'departments' | 'designations'>('departments');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDeptId, setEditingDeptId] = useState<number | null>(null);
  const [deptForm, setDeptForm] = useState({ code: '', name: '', description: '', manager_employee_id: '', budget: '' });

  const [desigModalOpen, setDesigModalOpen] = useState(false);
  const [editingDesigId, setEditingDesigId] = useState<number | null>(null);
  const [desigForm, setDesigForm] = useState({ title: '', department_id: '', level: 'Mid-Level', min_salary: '', max_salary: '' });

  const [selectedDeptDetail, setSelectedDeptDetail] = useState<{
    id: number;
    name: string;
    code: string;
    description: string;
    manager_name?: string;
    employees: EmployeeSummary[];
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [deptRes, desigRes, empRes] = await Promise.all([
        api.get<{ data: Department[] }>('/departments'),
        api.get<{ data: Designation[] }>('/designations'),
        api.get<{ data: EmployeeSummary[] }>('/employees?limit=100'),
      ]);
      setDepartments(deptRes.data.data);
      setDesignations(desigRes.data.data);
      setEmployees(empRes.data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const summary = useMemo(() => {
    const totalStaff = departments.reduce((acc, d) => acc + (d.employee_count || 0), 0);
    const totalBudget = departments.reduce((acc, d) => acc + Number(d.budget || 0), 0);
    return { totalStaff, totalBudget };
  }, [departments]);

  const openDeptModal = (dept?: Department) => {
    if (dept) {
      setEditingDeptId(dept.id);
      setDeptForm({
        code: dept.code,
        name: dept.name,
        description: dept.description || '',
        manager_employee_id: dept.manager_employee_id ? String(dept.manager_employee_id) : '',
        budget: String(dept.budget || 0),
      });
    } else {
      setEditingDeptId(null);
      setDeptForm({ code: '', name: '', description: '', manager_employee_id: '', budget: '500000' });
    }
    setDeptModalOpen(true);
  };

  const handleDeptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...deptForm,
        manager_employee_id: deptForm.manager_employee_id ? Number(deptForm.manager_employee_id) : null,
        budget: Number(deptForm.budget) || 0,
      };
      if (editingDeptId) {
        await api.put(`/departments/${editingDeptId}`, payload);
        showToast('Department updated.');
      } else {
        await api.post('/departments', payload);
        showToast('Department created.');
      }
      setDeptModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDeleteDept = async (dept: Department) => {
    try {
      await api.delete(`/departments/${dept.id}`);
      showToast(`Deleted department ${dept.name}.`);
      await loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const openDeptDetail = async (deptId: number) => {
    try {
      const { data } = await api.get<{ data: NonNullable<typeof selectedDeptDetail> }>(`/departments/${deptId}`);
      setSelectedDeptDetail(data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const openDesigModal = (desig?: Designation) => {
    if (desig) {
      setEditingDesigId(desig.id);
      setDesigForm({
        title: desig.title,
        department_id: String(desig.department_id),
        level: desig.level,
        min_salary: String(desig.min_salary),
        max_salary: String(desig.max_salary),
      });
    } else {
      setEditingDesigId(null);
      setDesigForm({
        title: '',
        department_id: departments[0]?.id ? String(departments[0].id) : '',
        level: 'Mid-Level',
        min_salary: '85000',
        max_salary: '125000',
      });
    }
    setDesigModalOpen(true);
  };

  const handleDesigSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...desigForm,
        department_id: Number(desigForm.department_id),
        min_salary: Number(desigForm.min_salary) || 0,
        max_salary: Number(desigForm.max_salary) || 0,
      };
      if (editingDesigId) {
        await api.put(`/designations/${editingDesigId}`, payload);
        showToast('Designation updated.');
      } else {
        await api.post('/designations', payload);
        showToast('Designation created.');
      }
      setDesigModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDeleteDesig = async (id: number) => {
    try {
      await api.delete(`/designations/${id}`);
      showToast('Designation deleted.');
      await loadData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Organization & Departments</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Structure business units, assign department heads, and calibrate role compensation bands.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => (tab === 'departments' ? openDeptModal() : openDesigModal())}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-4 py-2.5 text-sm font-medium hover:from-indigo-500 hover:to-violet-500 shadow-sm shadow-indigo-600/20 whitespace-nowrap shrink-0 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{tab === 'departments' ? 'New Department' : 'New Designation'}</span>
          </button>
        )}
      </div>

      {/* Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Departments',
            value: departments.length,
            sub: 'Active org units',
            Icon: Building2,
            tint: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400',
          },
          {
            label: 'Assigned Staff',
            value: summary.totalStaff,
            sub: 'Across all units',
            Icon: Users,
            tint: 'bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400',
          },
          {
            label: 'Total Annual Budget',
            value: formatCurrency(summary.totalBudget),
            sub: 'Operating allocation',
            Icon: DollarSign,
            tint: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400',
          },
          {
            label: 'Role Designations',
            value: designations.length,
            sub: 'Standardized bands',
            Icon: Layers,
            tint: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400',
          },
        ].map((item, idx) => {
          const Icon = item.Icon;
          return (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.05 }}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-1">{item.value}</p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{item.sub}</p>
                </div>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.tint}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
            </motion.div>
          );
        })}
      </section>

      {/* Switcher */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setTab('departments')}
          className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
            tab === 'departments'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Departments ({departments.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('designations')}
          className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
            tab === 'designations'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Designations ({designations.length})
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-52 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          ))}
        </div>
      ) : tab === 'departments' ? (
        departments.length === 0 ? (
          <EmptyState title="No departments configured" description="Create your first organizational department to assign employees." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {departments.map((dept, idx) => {
              const totalEmp = dept.employee_count ?? 0;
              const activeEmp = dept.active_count ?? 0;
              const activePct = totalEmp > 0 ? Math.round((activeEmp / totalEmp) * 100) : 0;

              return (
                <motion.div
                  key={dept.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.2) }}
                  whileHover={{ y: -2 }}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-md hover:border-indigo-200/80 dark:hover:border-indigo-900/60 transition-all"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          {dept.code}
                        </span>
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-2">{dept.name}</h3>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center shrink-0">
                        <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                      {dept.description || 'No department charter or description provided.'}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Department Head</span>
                      <div className="flex items-center gap-2">
                        {dept.manager_name && (
                          <Avatar src={dept.manager_avatar} name={dept.manager_name} size="sm" />
                        )}
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {dept.manager_name || 'Unassigned'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-slate-500 dark:text-slate-400">Active Workforce</span>
                        <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {activeEmp} / {totalEmp} ({activePct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all"
                          style={{ width: `${activePct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Annual Budget</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatCurrency(dept.budget)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <button
                        type="button"
                        onClick={() => openDeptDetail(dept.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-500"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>View Roster</span>
                      </button>

                      {canManage && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openDeptModal(dept)}
                            aria-label={`Edit ${dept.name}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteDept(dept)}
                              aria-label={`Delete ${dept.name}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )
      ) : (
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">Designation Title</th>
                  <th className="py-3.5 px-4">Department</th>
                  <th className="py-3.5 px-4">Level</th>
                  <th className="py-3.5 px-4 text-right">Salary Band</th>
                  <th className="py-3.5 px-4 text-right">Employees</th>
                  {canManage && <th className="py-3.5 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {designations.map((g) => (
                  <tr key={g.id} className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                          <Briefcase className="w-3.5 h-3.5" />
                        </div>
                        <span>{g.title}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">{g.department_name}</td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {g.level}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                      {formatCurrency(g.min_salary)} – {formatCurrency(g.max_salary)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {g.employee_count ?? 0}
                    </td>
                    {canManage && (
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openDesigModal(g)}
                            aria-label={`Edit ${g.title}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteDesig(g.id)}
                              aria-label={`Delete ${g.title}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Department Form Modal */}
      <Modal
        open={deptModalOpen}
        onClose={() => setDeptModalOpen(false)}
        title={editingDeptId ? 'Edit Department' : 'Create Department'}
        subtitle="Configure organizational unit metadata and leadership."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleDeptSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Code *</label>
              <input
                type="text"
                required
                value={deptForm.code}
                onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                placeholder="ENG"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono uppercase focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Department Name *</label>
              <input
                type="text"
                required
                value={deptForm.name}
                onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                placeholder="Engineering & Architecture"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Department Manager</label>
            <select
              value={deptForm.manager_employee_id}
              onChange={(e) => setDeptForm({ ...deptForm, manager_employee_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
            >
              <option value="">Unassigned</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.full_name} ({e.employee_code})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Annual Budget (USD)</label>
            <input
              type="number"
              min="0"
              value={deptForm.budget}
              onChange={(e) => setDeptForm({ ...deptForm, budget: e.target.value })}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Description</label>
            <textarea
              rows={3}
              value={deptForm.description}
              onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setDeptModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium hover:from-indigo-500 hover:to-violet-500">
              {editingDeptId ? 'Save Changes' : 'Create Department'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Designation Form Modal */}
      <Modal
        open={desigModalOpen}
        onClose={() => setDesigModalOpen(false)}
        title={editingDesigId ? 'Edit Designation' : 'Create Designation'}
        subtitle="Define job title, department alignment, and salary band."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleDesigSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Designation Title *</label>
            <input
              type="text"
              required
              value={desigForm.title}
              onChange={(e) => setDesigForm({ ...desigForm, title: e.target.value })}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Department *</label>
              <select
                required
                value={desigForm.department_id}
                onChange={(e) => setDesigForm({ ...desigForm, department_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Level</label>
              <input
                type="text"
                value={desigForm.level}
                onChange={(e) => setDesigForm({ ...desigForm, level: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Min Salary</label>
              <input
                type="number"
                value={desigForm.min_salary}
                onChange={(e) => setDesigForm({ ...desigForm, min_salary: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Max Salary</label>
              <input
                type="number"
                value={desigForm.max_salary}
                onChange={(e) => setDesigForm({ ...desigForm, max_salary: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setDesigModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium hover:from-indigo-500 hover:to-violet-500">
              {editingDesigId ? 'Save Designation' : 'Create Designation'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Department Roster Detail Modal */}
      <Modal
        open={Boolean(selectedDeptDetail)}
        onClose={() => setSelectedDeptDetail(null)}
        title={selectedDeptDetail ? `${selectedDeptDetail.name} (${selectedDeptDetail.code})` : ''}
        subtitle={selectedDeptDetail?.manager_name ? `Managed by ${selectedDeptDetail.manager_name}` : 'No manager assigned'}
      >
        {selectedDeptDetail && (
          <div className="space-y-4">
            {selectedDeptDetail.description && (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{selectedDeptDetail.description}</p>
            )}
            {selectedDeptDetail.employees.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No employees currently assigned to this department.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden">
                {selectedDeptDetail.employees.map((e) => (
                  <div key={e.id} className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <div className="flex items-center gap-3">
                      <Avatar src={e.avatar_url} name={e.full_name} size="sm" />
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{e.full_name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{e.designation_title} · <span className="font-mono">{e.employee_code}</span></p>
                      </div>
                    </div>
                    <StatusIndicator status={e.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
