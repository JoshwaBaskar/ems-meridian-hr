import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Plus, FileDown, CheckCircle2, Sparkles, DollarSign, Wallet, Receipt, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../services/api';
import { StatusIndicator } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { TableSkeleton } from '../components/ui/TableSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { exportSalarySlipPdf, formatCurrency, formatDateShort, formatMonthYear } from '../utils/formatters';
import type { Department, EmployeeSummary, PayrollRecord, PayrollStatus } from '../types';

export function PayrollPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isPrivileged = user?.role === 'ADMIN' || user?.role === 'HR';

  const now = new Date();
  const [records, setRecords] = useState<PayrollRecord[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [monthFilter, setMonthFilter] = useState('');
  const [yearFilter, setYearFilter] = useState(String(now.getFullYear()));
  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const [slipModal, setSlipModal] = useState<PayrollRecord | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchPeriod, setBatchPeriod] = useState({ month: now.getMonth() + 1, year: now.getFullYear() });

  const [form, setForm] = useState({
    employee_id: '',
    pay_month: now.getMonth() + 1,
    pay_year: now.getFullYear(),
    basic_salary: '9000',
    allowances: '1080',
    bonus: '0',
    deductions: '220',
    tax_deduction: '2116.80',
    status: 'DRAFT' as PayrollStatus,
    notes: '',
  });

  const loadPayroll = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ data: PayrollRecord[] }>('/payroll', {
        params: {
          month: monthFilter,
          year: yearFilter,
          status: statusFilter,
          departmentId: deptFilter,
        },
      });
      setRecords(data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [monthFilter, yearFilter, statusFilter, deptFilter, showToast]);

  useEffect(() => {
    loadPayroll();
    if (isPrivileged) {
      Promise.all([
        api.get<{ data: Department[] }>('/departments'),
        api.get<{ data: EmployeeSummary[] }>('/employees?limit=100'),
      ]).then(([dRes, eRes]) => {
        setDepartments(dRes.data.data);
        setEmployees(eRes.data.data);
        if (eRes.data.data[0]) {
          const first = eRes.data.data[0];
          const basic = Math.round(((first.base_salary || 96000) / 12) * 100) / 100;
          const allowances = Math.round(basic * 0.12 * 100) / 100;
          const tax = Math.round((basic + allowances) * 0.21 * 100) / 100;
          setForm((f) => ({
            ...f,
            employee_id: String(first.id),
            basic_salary: String(basic),
            allowances: String(allowances),
            tax_deduction: String(tax),
          }));
        }
      });
    }
  }, [isPrivileged, loadPayroll]);

  const computedNet =
    (Number(form.basic_salary) || 0) +
    (Number(form.allowances) || 0) +
    (Number(form.bonus) || 0) -
    (Number(form.deductions) || 0) -
    (Number(form.tax_deduction) || 0);

  const handleCreatePayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/payroll', {
        ...form,
        employee_id: Number(form.employee_id),
      });
      showToast('Payroll record saved.');
      setCreateOpen(false);
      await loadPayroll();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleGenerateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { data } = await api.post<{ message: string }>('/payroll/generate-monthly', {
        pay_month: batchPeriod.month,
        pay_year: batchPeriod.year,
      });
      showToast(data.message);
      setBatchOpen(false);
      await loadPayroll();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleStatusChange = async (id: number, status: PayrollStatus) => {
    try {
      await api.patch(`/payroll/${id}/status`, { status });
      showToast(`Payroll marked as ${status}.`);
      await loadPayroll();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const openSlip = async (id: number) => {
    try {
      const { data } = await api.get<{ data: PayrollRecord }>(`/payroll/${id}/slip`);
      setSlipModal(data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const overviewStats = useMemo(() => {
    const totalNet = records.reduce((acc, r) => acc + Number(r.net_salary || 0), 0);
    const avgNet = records.length > 0 ? totalNet / records.length : 0;
    const paidCount = records.filter((r) => r.status === 'PAID').length;
    const pendingCount = records.filter((r) => r.status !== 'PAID').length;
    return { totalNet, avgNet, paidCount, pendingCount };
  }, [records]);

  const distributionSeries = useMemo(() => {
    const periodMap = new Map<string, { label: string; sortKey: number; Net: number; Taxes: number }>();
    for (const r of records) {
      const key = `${r.pay_year}-${String(r.pay_month).padStart(2, '0')}`;
      const existing = periodMap.get(key) || {
        label: formatMonthYear(r.pay_month, r.pay_year),
        sortKey: r.pay_year * 100 + r.pay_month,
        Net: 0,
        Taxes: 0,
      };
      existing.Net += Number(r.net_salary || 0);
      existing.Taxes += Number(r.deductions || 0) + Number(r.tax_deduction || 0);
      periodMap.set(key, existing);
    }
    return Array.from(periodMap.values())
      .sort((a, b) => a.sortKey - b.sortKey)
      .map((item) => ({
        period: item.label,
        Net: Math.round(item.Net),
        Taxes: Math.round(item.Taxes),
      }));
  }, [records]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Payroll & Salary Slips</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage compensation cycles, review withholdings, and issue downloadable PDF salary slips.
          </p>
        </div>

        {isPrivileged && (
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => setBatchOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              <span>Generate Monthly Cycle</span>
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-4 py-2.5 text-xs font-medium hover:from-indigo-500 hover:to-violet-500 shadow-sm shadow-indigo-600/20 whitespace-nowrap transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add / Adjust Payroll</span>
            </button>
          </div>
        )}
      </div>

      {/* Salary Overview Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Net Disbursement',
            value: formatCurrency(overviewStats.totalNet),
            sub: `${records.length} record(s) in view`,
            Icon: DollarSign,
            tint: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400',
          },
          {
            label: 'Average Net Pay',
            value: formatCurrency(overviewStats.avgNet),
            sub: 'Per pay statement',
            Icon: Wallet,
            tint: 'bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400',
          },
          {
            label: 'Disbursed (Paid)',
            value: overviewStats.paidCount,
            sub: 'Completed transfers',
            Icon: Receipt,
            tint: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400',
          },
          {
            label: 'Pending / Draft',
            value: overviewStats.pendingCount,
            sub: 'Awaiting disbursement',
            Icon: Clock,
            tint: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400',
          },
        ].map((card, idx) => {
          const Icon = card.Icon;
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.05 }}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</p>
                  <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-1">{card.value}</p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{card.sub}</p>
                </div>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${card.tint}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
            </motion.div>
          );
        })}
      </section>

      {/* Salary Distribution Chart */}
      {!loading && distributionSeries.length > 0 && (
        <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Monthly Payroll Distribution</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Net compensation vs benefits & tax withholdings across pay periods</p>
            </div>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distributionSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: '1px solid #1E293B',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Net" name="Net Pay ($)" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Taxes" name="Taxes & Deductions ($)" fill="#7C3AED" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <select
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          aria-label="Filter by month"
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium"
        >
          <option value="">All Months</option>
          {Array.from({ length: 12 }).map((_, i) => (
            <option key={i + 1} value={i + 1}>
              {new Date(2026, i, 1).toLocaleDateString('en-US', { month: 'long' })}
            </option>
          ))}
        </select>

        <input
          type="number"
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          aria-label="Filter by year"
          className="w-24 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-mono"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by payroll status"
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium"
        >
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PROCESSED">Processed</option>
          <option value="PAID">Paid</option>
        </select>

        {isPrivileged && (
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="Filter by department"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <TableSkeleton rows={6} cols={7} />
      ) : records.length === 0 ? (
        <EmptyState
          title="No payroll records found"
          description="Generate a monthly payroll run or adjust your period filters."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">Period</th>
                  <th className="py-3.5 px-4">Employee</th>
                  <th className="py-3.5 px-4 text-right">Basic</th>
                  <th className="py-3.5 px-4 text-right">Allowances + Bonus</th>
                  <th className="py-3.5 px-4 text-right">Deductions + Tax</th>
                  <th className="py-3.5 px-4 text-right">Net Salary</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatMonthYear(rec.pay_month, rec.pay_year)}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{rec.full_name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{rec.employee_code}</span> · {rec.department_name}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">{formatCurrency(rec.basic_salary)}</td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-emerald-600 dark:text-emerald-400">
                      +{formatCurrency(rec.allowances + rec.bonus)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-rose-600 dark:text-rose-400">
                      -{formatCurrency(rec.deductions + rec.tax_deduction)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(rec.net_salary)}
                    </td>
                    <td className="py-3.5 px-4"><StatusIndicator status={rec.status} /></td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openSlip(rec.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
                        >
                          <FileDown className="w-3.5 h-3.5 text-indigo-500" />
                          <span>Slip</span>
                        </button>
                        {isPrivileged && rec.status === 'DRAFT' && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(rec.id, 'PROCESSED')}
                            className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-500 whitespace-nowrap transition-colors"
                          >
                            Process
                          </button>
                        )}
                        {isPrivileged && rec.status === 'PROCESSED' && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(rec.id, 'PAID')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-500 whitespace-nowrap transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Paid</span>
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

      {/* Professional Salary Slip Modal */}
      <Modal
        open={Boolean(slipModal)}
        onClose={() => setSlipModal(null)}
        title="Official Salary Statement"
        subtitle={slipModal ? `Pay Period · ${formatMonthYear(slipModal.pay_month, slipModal.pay_year)}` : ''}
        maxWidthClass="max-w-2xl"
      >
        {slipModal && (
          <div className="space-y-5">
            {/* Paystub Header Banner */}
            <div className="rounded-2xl bg-slate-900 text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300">Meridian HR Payroll</p>
                <h3 className="text-lg font-bold mt-0.5">{slipModal.full_name}</h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  <span className="font-mono">{slipModal.employee_code}</span> · {slipModal.designation_title} · {slipModal.department_name}
                </p>
              </div>
              <div className="sm:text-right">
                <StatusIndicator status={slipModal.status} />
                <p className="text-2xl font-bold font-mono tabular-nums mt-2 text-white">
                  {formatCurrency(slipModal.net_salary)}
                </p>
                <p className="text-[11px] text-slate-400">Net Take-Home Pay</p>
              </div>
            </div>

            {/* Two-Column Earnings & Deductions Breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Earnings</h4>
                <div className="flex justify-between text-xs py-1 border-b border-slate-200/60 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">Basic Salary</span>
                  <span className="font-mono font-medium tabular-nums">{formatCurrency(slipModal.basic_salary)}</span>
                </div>
                <div className="flex justify-between text-xs py-1 border-b border-slate-200/60 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">Allowances</span>
                  <span className="font-mono font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                    +{formatCurrency(slipModal.allowances)}
                  </span>
                </div>
                <div className="flex justify-between text-xs py-1">
                  <span className="text-slate-600 dark:text-slate-400">Performance Bonus</span>
                  <span className="font-mono font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                    +{formatCurrency(slipModal.bonus)}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-bold pt-2 border-t border-slate-200 dark:border-slate-800">
                  <span>Gross Earnings</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(slipModal.basic_salary + slipModal.allowances + slipModal.bonus)}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">Deductions</h4>
                <div className="flex justify-between text-xs py-1 border-b border-slate-200/60 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">Benefits & Deductions</span>
                  <span className="font-mono font-medium tabular-nums text-rose-600 dark:text-rose-400">
                    -{formatCurrency(slipModal.deductions)}
                  </span>
                </div>
                <div className="flex justify-between text-xs py-1 border-b border-slate-200/60 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">Tax Withholding</span>
                  <span className="font-mono font-medium tabular-nums text-rose-600 dark:text-rose-400">
                    -{formatCurrency(slipModal.tax_deduction)}
                  </span>
                </div>
                <div className="flex justify-between text-xs py-1">
                  <span className="text-slate-600 dark:text-slate-400">Disbursement Date</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {slipModal.paid_at ? formatDateShort(slipModal.paid_at) : 'Pending'}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-bold pt-2 border-t border-slate-200 dark:border-slate-800">
                  <span>Total Withheld</span>
                  <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400">
                    -{formatCurrency(slipModal.deductions + slipModal.tax_deduction)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200/80 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {slipModal.paid_at ? `Disbursed on ${formatDateShort(slipModal.paid_at)}` : 'Statement ready for review'}
              </span>
              <button
                type="button"
                onClick={() => exportSalarySlipPdf(slipModal)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-4 py-2.5 text-xs font-medium hover:from-indigo-500 hover:to-violet-500 shadow-sm shadow-indigo-600/20 transition-all"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Download PDF Slip</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Payroll Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create / Update Payroll Record">
        <form onSubmit={handleCreatePayroll} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Employee *</label>
              <select
                required
                value={form.employee_id}
                onChange={(e) => {
                  const emp = employees.find((item) => String(item.id) === e.target.value);
                  const basic = emp?.base_salary ? Math.round((emp.base_salary / 12) * 100) / 100 : 8000;
                  const allowances = Math.round(basic * 0.12 * 100) / 100;
                  const tax = Math.round((basic + allowances) * 0.21 * 100) / 100;
                  setForm({
                    ...form,
                    employee_id: e.target.value,
                    basic_salary: String(basic),
                    allowances: String(allowances),
                    tax_deduction: String(tax),
                  });
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>{e.full_name} ({e.employee_code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Month *</label>
              <select
                value={form.pay_month}
                onChange={(e) => setForm({ ...form, pay_month: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              >
                {Array.from({ length: 12 }).map((_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {new Date(2026, i, 1).toLocaleDateString('en-US', { month: 'long' })}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Year *</label>
              <input
                type="number"
                required
                value={form.pay_year}
                onChange={(e) => setForm({ ...form, pay_year: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as PayrollStatus })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              >
                <option value="DRAFT">Draft</option>
                <option value="PROCESSED">Processed</option>
                <option value="PAID">Paid</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Basic Salary</label>
              <input type="number" step="0.01" value={form.basic_salary} onChange={(e) => setForm({ ...form, basic_salary: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Allowances</label>
              <input type="number" step="0.01" value={form.allowances} onChange={(e) => setForm({ ...form, allowances: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Bonus</label>
              <input type="number" step="0.01" value={form.bonus} onChange={(e) => setForm({ ...form, bonus: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Deductions</label>
              <input type="number" step="0.01" value={form.deductions} onChange={(e) => setForm({ ...form, deductions: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Tax Deduction</label>
              <input type="number" step="0.01" value={form.tax_deduction} onChange={(e) => setForm({ ...form, tax_deduction: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none" />
            </div>
            <div className="flex flex-col justify-end rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 px-3.5 py-2">
              <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-300">Computed Net Salary</span>
              <span className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">{formatCurrency(computedNet)}</span>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium hover:from-indigo-500 hover:to-violet-500">Save Payroll</button>
          </div>
        </form>
      </Modal>

      {/* Bulk Generate Monthly Payroll Modal */}
      <Modal open={batchOpen} onClose={() => setBatchOpen(false)} title="Generate Monthly Payroll Cycle" maxWidthClass="max-w-md">
        <form onSubmit={handleGenerateBatch} className="space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Creates draft payroll entries for all non-terminated employees who do not already have a record for the selected period.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Month</label>
              <select
                value={batchPeriod.month}
                onChange={(e) => setBatchPeriod({ ...batchPeriod, month: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              >
                {Array.from({ length: 12 }).map((_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {new Date(2026, i, 1).toLocaleDateString('en-US', { month: 'long' })}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Year</label>
              <input
                type="number"
                value={batchPeriod.year}
                onChange={(e) => setBatchPeriod({ ...batchPeriod, year: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setBatchOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium hover:from-indigo-500 hover:to-violet-500">Run Cycle</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
