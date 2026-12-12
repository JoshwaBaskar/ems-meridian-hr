import { useCallback, useEffect, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { FileDown, FileSpreadsheet } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../services/api';
import { TableSkeleton } from '../components/ui/TableSkeleton';
import { StatusIndicator } from '../components/ui/StatusBadge';
import { exportReportToPdf, exportRowsToCsv, formatCurrency, formatMonthYear } from '../utils/formatters';

type ReportTab = 'employees' | 'departments' | 'attendance' | 'leaves' | 'payroll';

interface ReportsResponse {
  year: number;
  employeeReport: {
    employee_code: string;
    full_name: string;
    email: string;
    department_name: string;
    designation_title: string;
    employment_type: string;
    status: string;
    joining_date: string;
    base_salary: number;
  }[];
  departmentReport: {
    code: string;
    name: string;
    budget: number;
    manager_name: string | null;
    headcount: number;
    avg_salary: number;
    total_annual_salary: number;
  }[];
  attendanceReport: {
    employee_code: string;
    full_name: string;
    department_name: string;
    present_days: number;
    late_days: number;
    absent_days: number;
    leave_days: number;
    total_hours: number;
  }[];
  leaveReport: {
    category: string;
    status: string;
    request_count: number;
    total_days: number;
  }[];
  payrollMonthlyTrend: {
    pay_year: number;
    pay_month: number;
    employee_count: number;
    total_basic: number;
    total_additions: number;
    total_deductions: number;
    total_net: number;
  }[];
}

export function ReportsPage() {
  const { showToast } = useToast();
  const [year, setYear] = useState(new Date().getFullYear());
  const [tab, setTab] = useState<ReportTab>('employees');
  const [data, setData] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<ReportsResponse>('/reports/summary', { params: { year } });
      setData(res.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [year, showToast]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleExport = (format: 'csv' | 'pdf') => {
    if (!data) return;

    if (tab === 'employees') {
      const headers = ['Employee ID', 'Name', 'Email', 'Department', 'Designation', 'Type', 'Status', 'Joined', 'Annual Salary'];
      const rows = data.employeeReport.map((r) => [
        r.employee_code, r.full_name, r.email, r.department_name, r.designation_title, r.employment_type, r.status, r.joining_date, r.base_salary,
      ]);
      if (format === 'csv') exportRowsToCsv(`employees_report_${year}.csv`, headers, rows);
      else exportReportToPdf('Employee Roster Report', `Year ${year}`, headers, rows, `employees_report_${year}.pdf`);
    } else if (tab === 'departments') {
      const headers = ['Code', 'Department', 'Manager', 'Headcount', 'Avg Salary', 'Total Annual Payroll', 'Annual Budget'];
      const rows = data.departmentReport.map((r) => [
        r.code, r.name, r.manager_name || 'Unassigned', r.headcount, formatCurrency(r.avg_salary), formatCurrency(r.total_annual_salary), formatCurrency(r.budget),
      ]);
      if (format === 'csv') exportRowsToCsv(`department_report_${year}.csv`, headers, rows);
      else exportReportToPdf('Department Compensation & Headcount', `Year ${year}`, headers, rows, `department_report_${year}.pdf`);
    } else if (tab === 'attendance') {
      const headers = ['Employee ID', 'Name', 'Department', 'Present', 'Late', 'Absent', 'On Leave', 'Total Hours'];
      const rows = data.attendanceReport.map((r) => [
        r.employee_code, r.full_name, r.department_name, r.present_days, r.late_days, r.absent_days, r.leave_days, r.total_hours,
      ]);
      if (format === 'csv') exportRowsToCsv(`attendance_report_${year}.csv`, headers, rows);
      else exportReportToPdf('Annual Attendance Summary', `Year ${year}`, headers, rows, `attendance_report_${year}.pdf`);
    } else if (tab === 'leaves') {
      const headers = ['Category', 'Status', 'Requests', 'Total Days'];
      const rows = data.leaveReport.map((r) => [r.category, r.status, r.request_count, r.total_days]);
      if (format === 'csv') exportRowsToCsv(`leave_report_${year}.csv`, headers, rows);
      else exportReportToPdf('Leave Utilization Report', `Year ${year}`, headers, rows, `leave_report_${year}.pdf`);
    } else {
      const headers = ['Period', 'Employees', 'Basic Total', 'Allowances & Bonus', 'Deductions & Tax', 'Net Disbursed'];
      const rows = data.payrollMonthlyTrend.map((r) => [
        formatMonthYear(r.pay_month, r.pay_year), r.employee_count, formatCurrency(r.total_basic), formatCurrency(r.total_additions), formatCurrency(r.total_deductions), formatCurrency(r.total_net),
      ]);
      if (format === 'csv') exportRowsToCsv(`payroll_report_${year}.csv`, headers, rows);
      else exportReportToPdf('Monthly Payroll Disbursement Report', `Year ${year}`, headers, rows, `payroll_report_${year}.pdf`);
    }

    showToast(`Exported ${tab} report as ${format.toUpperCase()}.`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Reports & Workforce Analytics</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Generate workforce, attendance, leave, and payroll reports with one-click CSV & PDF exports.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            aria-label="Analytics year"
            className="w-24 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-mono"
          />
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-4 py-2 text-xs font-medium hover:from-indigo-500 hover:to-violet-500 shadow-sm shadow-indigo-600/20 whitespace-nowrap transition-all"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Category Switcher */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl w-fit">
        {(
          [
            ['employees', 'Employees'],
            ['departments', 'Departments'],
            ['attendance', 'Attendance'],
            ['leaves', 'Leave Summary'],
            ['payroll', 'Payroll Analytics'],
          ] as [ReportTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
              tab === key
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading || !data ? (
        <TableSkeleton rows={6} cols={6} />
      ) : (
        <div className="space-y-6">
          {/* Analytics Charts */}
          {tab === 'departments' && data.departmentReport.length > 0 && (
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">Annual Payroll vs Department Budget ({year})</h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.departmentReport.map((d) => ({
                      name: d.code,
                      Payroll: d.total_annual_salary,
                      Budget: d.budget,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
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
                    <Bar dataKey="Payroll" name="Annual Payroll ($)" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Budget" name="Allocated Budget ($)" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {tab === 'payroll' && data.payrollMonthlyTrend.length > 0 && (
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">Monthly Payroll Cost Breakdown ({year})</h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.payrollMonthlyTrend.map((m) => ({
                      period: formatMonthYear(m.pay_month, m.pay_year),
                      Net: m.total_net,
                      Deductions: m.total_deductions,
                    }))}
                  >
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
                    <Bar dataKey="Net" name="Net Disbursed ($)" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Deductions" name="Taxes & Deductions ($)" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Data Table */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="overflow-x-auto">
              {tab === 'employees' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 text-slate-500 font-semibold">
                      <th className="py-3.5 px-4">ID</th>
                      <th className="py-3.5 px-4">Name</th>
                      <th className="py-3.5 px-4">Department</th>
                      <th className="py-3.5 px-4">Designation</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Annual Salary</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.employeeReport.map((r) => (
                      <tr key={r.employee_code} className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-slate-500">{r.employee_code}</td>
                        <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-100">{r.full_name}</td>
                        <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{r.department_name}</td>
                        <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{r.designation_title}</td>
                        <td className="py-3.5 px-4"><StatusIndicator status={r.status} /></td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">{formatCurrency(r.base_salary)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === 'departments' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 text-slate-500 font-semibold">
                      <th className="py-3.5 px-4">Code</th>
                      <th className="py-3.5 px-4">Department</th>
                      <th className="py-3.5 px-4">Manager</th>
                      <th className="py-3.5 px-4 text-right">Headcount</th>
                      <th className="py-3.5 px-4 text-right">Avg Salary</th>
                      <th className="py-3.5 px-4 text-right">Annual Payroll</th>
                      <th className="py-3.5 px-4 text-right">Budget</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.departmentReport.map((r) => (
                      <tr key={r.code} className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-semibold text-indigo-600 dark:text-indigo-400">{r.code}</td>
                        <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-100">{r.name}</td>
                        <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{r.manager_name || 'Unassigned'}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums">{r.headcount}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums">{formatCurrency(r.avg_salary)}</td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">{formatCurrency(r.total_annual_salary)}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums">{formatCurrency(r.budget)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === 'attendance' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 text-slate-500 font-semibold">
                      <th className="py-3.5 px-4">ID</th>
                      <th className="py-3.5 px-4">Employee</th>
                      <th className="py-3.5 px-4">Department</th>
                      <th className="py-3.5 px-4 text-right">Present</th>
                      <th className="py-3.5 px-4 text-right">Late</th>
                      <th className="py-3.5 px-4 text-right">Absent</th>
                      <th className="py-3.5 px-4 text-right">Total Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.attendanceReport.map((r) => (
                      <tr key={r.employee_code} className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-slate-500">{r.employee_code}</td>
                        <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-100">{r.full_name}</td>
                        <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{r.department_name}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">{r.present_days}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">{r.late_days}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">{r.absent_days}</td>
                        <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums">{r.total_hours.toFixed(2)}h</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === 'leaves' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 text-slate-500 font-semibold">
                      <th className="py-3.5 px-4">Leave Category</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Requests</th>
                      <th className="py-3.5 px-4 text-right">Total Days</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.leaveReport.map((r, i) => (
                      <tr key={i} className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-100">{r.category}</td>
                        <td className="py-3.5 px-4"><StatusIndicator status={r.status} /></td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums">{r.request_count}</td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">{r.total_days}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === 'payroll' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 text-slate-500 font-semibold">
                      <th className="py-3.5 px-4">Period</th>
                      <th className="py-3.5 px-4 text-right">Employees</th>
                      <th className="py-3.5 px-4 text-right">Basic Total</th>
                      <th className="py-3.5 px-4 text-right">Allowances + Bonus</th>
                      <th className="py-3.5 px-4 text-right">Deductions + Tax</th>
                      <th className="py-3.5 px-4 text-right">Net Disbursed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.payrollMonthlyTrend.map((r) => (
                      <tr key={`${r.pay_year}-${r.pay_month}`} className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-100">{formatMonthYear(r.pay_month, r.pay_year)}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums">{r.employee_count}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums">{formatCurrency(r.total_basic)}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">+{formatCurrency(r.total_additions)}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">-{formatCurrency(r.total_deductions)}</td>
                        <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums">{formatCurrency(r.total_net)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
