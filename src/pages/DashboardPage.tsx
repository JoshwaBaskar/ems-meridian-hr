import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Users,
  UserCheck,
  CalendarOff,
  CalendarClock,
  LogIn,
  LogOut,
  Plus,
  ArrowUpRight,
  Cake,
  Award,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../services/api';
import { Avatar } from '../components/ui/Avatar';
import { StatusIndicator } from '../components/ui/StatusBadge';
import { formatCurrency, formatDateShort, formatMonthYear } from '../utils/formatters';
import type { AttendanceRecord, EmployeeSummary, LeaveBalance, LeaveRequest, PayrollRecord } from '../types';

interface OrgDashboardData {
  scope: 'ORG';
  metrics: {
    totalEmployees: number;
    activeEmployees: number;
    departmentCount: number;
    presentToday: number;
    lateToday: number;
    absentToday: number;
    onLeaveToday: number;
    pendingLeaves: number;
    attendancePercentage: number;
  };
  recentAdditions: EmployeeSummary[];
  departmentDistribution: {
    id: number;
    code: string;
    name: string;
    headcount: number;
    activeCount: number;
    budget: number;
  }[];
  monthlyHiring: { month: string; hires: number }[];
  attendanceTrend: { date: string; present: number; late: number; away: number }[];
  recentAuditLogs: {
    id: number;
    actor_email: string;
    actor_role: string;
    action: string;
    entity_type: string;
    summary: string;
    created_at: string;
  }[];
}

interface EmployeeDashboardData {
  scope: 'EMPLOYEE';
  todayAttendance: AttendanceRecord | null;
  monthStats: {
    totalLoggedDays: number;
    presentDays: number;
    lateDays: number;
    totalHours: number;
  };
  leaveBalance: LeaveBalance | null;
  recentLeaves: LeaveRequest[];
  latestPayroll: PayrollRecord | null;
  recentAttendance: AttendanceRecord[];
}

type DashboardData = OrgDashboardData | EmployeeDashboardData;

const DONUT_COLORS = ['#4F46E5', '#7C3AED', '#10B981', '#F59E0B', '#0EA5E9', '#EC4899'];

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

function getNextOccurrence(dateStr: string): { daysUntil: number; nextDate: Date; years: number } | null {
  if (!dateStr) return null;
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [origYear, month, day] = parts;
  const today = new Date();
  const baseToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let next = new Date(today.getFullYear(), month - 1, day);
  if (next < baseToday) {
    next = new Date(today.getFullYear() + 1, month - 1, day);
  }
  const daysUntil = Math.round((next.getTime() - baseToday.getTime()) / (1000 * 60 * 60 * 24));
  const years = next.getFullYear() - origYear;
  return { daysUntil, nextDate: next, years };
}

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [allEmployees, setAllEmployees] = useState<EmployeeSummary[]>([]);
  const [allLeaves, setAllLeaves] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkingAction, setCheckingAction] = useState(false);

  const isPrivileged = user?.role === 'ADMIN' || user?.role === 'HR';

  const loadDashboard = useCallback(async () => {
    try {
      const requests: Promise<unknown>[] = [api.get<DashboardData>('/dashboard/summary')];
      if (isPrivileged) {
        requests.push(api.get<{ data: EmployeeSummary[] }>('/employees?limit=100'));
        requests.push(api.get<{ data: LeaveRequest[] }>('/leaves'));
      }
      const results = await Promise.all(requests);
      setData((results[0] as { data: DashboardData }).data);
      if (isPrivileged) {
        setAllEmployees((results[1] as { data: { data: EmployeeSummary[] } }).data.data);
        setAllLeaves((results[2] as { data: { data: LeaveRequest[] } }).data.data);
      }
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to load dashboard.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [isPrivileged, showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleCheckIn = async () => {
    setCheckingAction(true);
    try {
      await api.post('/attendance/check-in');
      showToast('Checked in successfully for today.');
      await loadDashboard();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setCheckingAction(false);
    }
  };

  const handleCheckOut = async () => {
    setCheckingAction(true);
    try {
      await api.post('/attendance/check-out');
      showToast('Checked out and logged working hours.');
      await loadDashboard();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setCheckingAction(false);
    }
  };

  const cumulativeGrowthSeries = useMemo(() => {
    if (!data || data.scope !== 'ORG') return [];
    let running = 0;
    return data.monthlyHiring.map((m) => {
      running += m.hires;
      return { month: m.month, hires: m.hires, headcount: running };
    });
  }, [data]);

  const leaveCategoryStats = useMemo(() => {
    const counts: Record<string, { total: number; approved: number; pending: number }> = {
      CASUAL: { total: 0, approved: 0, pending: 0 },
      SICK: { total: 0, approved: 0, pending: 0 },
      EARNED: { total: 0, approved: 0, pending: 0 },
      UNPAID: { total: 0, approved: 0, pending: 0 },
    };
    for (const l of allLeaves) {
      const bucket = counts[l.category] || { total: 0, approved: 0, pending: 0 };
      bucket.total += l.total_days;
      if (l.status === 'APPROVED') bucket.approved += l.total_days;
      if (l.status === 'PENDING') bucket.pending += l.total_days;
      counts[l.category] = bucket;
    }
    return Object.entries(counts).map(([category, vals]) => ({ category, ...vals }));
  }, [allLeaves]);

  const upcomingMilestones = useMemo(() => {
    const items: {
      id: string;
      type: 'BIRTHDAY' | 'ANNIVERSARY';
      employee: EmployeeSummary;
      daysUntil: number;
      dateLabel: string;
      years: number;
    }[] = [];

    for (const emp of allEmployees) {
      if (emp.date_of_birth) {
        const occ = getNextOccurrence(emp.date_of_birth);
        if (occ) {
          items.push({
            id: `bday-${emp.id}`,
            type: 'BIRTHDAY',
            employee: emp,
            daysUntil: occ.daysUntil,
            dateLabel: occ.nextDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            years: occ.years,
          });
        }
      }
      if (emp.joining_date) {
        const occ = getNextOccurrence(emp.joining_date);
        if (occ && occ.years >= 1) {
          items.push({
            id: `anniv-${emp.id}`,
            type: 'ANNIVERSARY',
            employee: emp,
            daysUntil: occ.daysUntil,
            dateLabel: occ.nextDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            years: occ.years,
          });
        }
      }
    }

    return items.sort((a, b) => a.daysUntil - b.daysUntil).slice(0, 6);
  }, [allEmployees]);

  const firstName = (user?.employee?.full_name || user?.email || 'there').split(/[\s@]/)[0];
  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-28 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          <div className="h-80 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        </div>
      </div>
    );
  }

  if (data.scope === 'EMPLOYEE') {
    const lb = data.leaveBalance;
    const totalRemaining = lb
      ? (lb.casual_total - lb.casual_used) + (lb.sick_total - lb.sick_used) + (lb.earned_total - lb.earned_used)
      : 0;
    const todayAtt = data.todayAttendance;

    return (
      <div className="space-y-6">
        {/* Welcome Banner */}
        <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-gradient-to-br from-white via-white to-indigo-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/20 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div>
            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">{todayFormatted}</p>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
              {getGreeting()}, {firstName}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {user?.employee?.designation_title || 'Team Member'} · {user?.employee?.department_name || 'Organization'} · {user?.employee?.employee_code}
            </p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {!todayAtt?.check_in ? (
              <button
                type="button"
                disabled={checkingAction}
                onClick={handleCheckIn}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-4 py-2.5 text-sm font-medium hover:from-indigo-500 hover:to-violet-500 shadow-sm shadow-indigo-600/20 disabled:opacity-50 whitespace-nowrap transition-all"
              >
                <LogIn className="w-4 h-4" />
                <span>Check In Today</span>
              </button>
            ) : !todayAtt.check_out ? (
              <button
                type="button"
                disabled={checkingAction}
                onClick={handleCheckOut}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white px-4 py-2.5 text-sm font-medium hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap transition-all"
              >
                <LogOut className="w-4 h-4" />
                <span>Check Out (In at {todayAtt.check_in})</span>
              </button>
            ) : (
              <div className="text-xs font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 rounded-xl px-3.5 py-2">
                Logged Today: {todayAtt.check_in} – {todayAtt.check_out} ({todayAtt.working_hours}h)
              </div>
            )}
            <Link
              to="/leaves"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Request Leave</span>
            </Link>
          </div>
        </section>

        {/* Employee KPI Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            {
              label: 'Present Days (Month)',
              value: data.monthStats.presentDays,
              sub: `${data.monthStats.lateDays} late arrival(s)`,
              color: 'from-emerald-500/15 to-emerald-500/5 text-emerald-600 dark:text-emerald-400',
              Icon: UserCheck,
            },
            {
              label: 'Hours Logged (Month)',
              value: `${data.monthStats.totalHours}h`,
              sub: `Across ${data.monthStats.totalLoggedDays} working day(s)`,
              color: 'from-indigo-500/15 to-indigo-500/5 text-indigo-600 dark:text-indigo-400',
              Icon: TrendingUp,
            },
            {
              label: 'Remaining Leave',
              value: `${totalRemaining} days`,
              sub: lb ? `Casual ${lb.casual_total - lb.casual_used} · Sick ${lb.sick_total - lb.sick_used} · Earned ${lb.earned_total - lb.earned_used}` : 'Annual allowance',
              color: 'from-violet-500/15 to-violet-500/5 text-violet-600 dark:text-violet-400',
              Icon: CalendarOff,
            },
            {
              label: 'Latest Net Salary',
              value: data.latestPayroll ? formatCurrency(data.latestPayroll.net_salary) : '—',
              sub: data.latestPayroll ? `${formatMonthYear(data.latestPayroll.pay_month, data.latestPayroll.pay_year)} · ${data.latestPayroll.status}` : 'No payslip issued',
              color: 'from-amber-500/15 to-amber-500/5 text-amber-600 dark:text-amber-400',
              Icon: Award,
            },
          ].map((card, idx) => {
            const Icon = card.Icon;
            return (
              <motion.div
                key={card.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.05 }}
                className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300 dark:hover:border-slate-700 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</span>
                  <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${card.color} flex items-center justify-center`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-3">
                  {card.value}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">{card.sub}</p>
              </motion.div>
            );
          })}
        </section>

        {/* Recent Attendance & Leave Requests */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recent Attendance</h3>
              <Link to="/attendance" className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
                Open Calendar
              </Link>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentAttendance.map((row) => (
                <div key={row.id} className="px-5 py-3.5 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">{formatDateShort(row.work_date)}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                      {row.check_in || '—'} to {row.check_out || '—'} · {row.working_hours}h
                    </p>
                  </div>
                  <StatusIndicator status={row.status} />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">My Leave Requests</h3>
              <Link to="/leaves" className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
                Manage Leaves
              </Link>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentLeaves.length === 0 ? (
                <div className="px-5 py-8 text-center text-sm text-slate-500">No leave requests submitted yet.</div>
              ) : (
                data.recentLeaves.map((leave) => (
                  <div key={leave.id} className="px-5 py-3.5 flex items-center justify-between text-sm gap-4">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {leave.category} · {leave.total_days} day(s)
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                        {formatDateShort(leave.start_date)} – {formatDateShort(leave.end_date)}
                      </p>
                    </div>
                    <StatusIndicator status={leave.status} />
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // --- ADMIN / HR Executive Dashboard ---
  const { metrics } = data;
  const recentHiresCount = data.monthlyHiring.length > 0 ? data.monthlyHiring[data.monthlyHiring.length - 1].hires : 0;
  const growthPct = metrics.totalEmployees > 0
    ? Math.round((recentHiresCount / metrics.totalEmployees) * 1000) / 10
    : 0;

  const statCards = [
    {
      label: 'Total Employees',
      value: metrics.totalEmployees,
      sub: `${metrics.activeEmployees} active across ${metrics.departmentCount} departments`,
      trend: growthPct > 0 ? `+${growthPct}% recent hires` : undefined,
      iconBg: 'from-indigo-500/15 to-violet-500/15 text-indigo-600 dark:text-indigo-400',
      Icon: Users,
      to: '/employees',
    },
    {
      label: 'Present Today',
      value: metrics.presentToday,
      sub: `${metrics.attendancePercentage}% attendance rate · ${metrics.lateToday} late`,
      trend: `${metrics.attendancePercentage}% rate`,
      iconBg: 'from-emerald-500/15 to-emerald-500/5 text-emerald-600 dark:text-emerald-400',
      Icon: UserCheck,
      to: '/attendance',
    },
    {
      label: 'On Leave',
      value: metrics.onLeaveToday,
      sub: `${metrics.absentToday} unscheduled absence(s) today`,
      iconBg: 'from-violet-500/15 to-violet-500/5 text-violet-600 dark:text-violet-400',
      Icon: CalendarOff,
      to: '/leaves',
    },
    {
      label: 'Pending Approvals',
      value: metrics.pendingLeaves,
      sub: 'Leave requests awaiting HR/Admin review',
      iconBg: 'from-amber-500/15 to-amber-500/5 text-amber-600 dark:text-amber-400',
      Icon: CalendarClock,
      to: '/leaves',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-gradient-to-br from-white via-white to-indigo-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/20 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div>
          <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">{todayFormatted}</p>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            {getGreeting()}, {firstName}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {metrics.presentToday} of {metrics.activeEmployees} active team members are present today ({metrics.attendancePercentage}% attendance) and {metrics.pendingLeaves} leave request(s) need review.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <Link
            to="/employees?new=1"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-4 py-2 text-xs font-medium hover:from-indigo-500 hover:to-violet-500 shadow-sm shadow-indigo-600/20 whitespace-nowrap transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Employee</span>
          </Link>
          <Link
            to="/leaves"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
          >
            <span>Review Leaves ({metrics.pendingLeaves})</span>
          </Link>
          <Link
            to="/payroll"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
          >
            <span>Run Payroll</span>
          </Link>
        </div>
      </section>

      {/* Staggered KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((card, idx) => {
          const Icon = card.Icon;
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ y: -2 }}
            >
              <Link
                to={card.to}
                className="block rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-indigo-300/70 dark:hover:border-indigo-800/70 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</span>
                  <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${card.iconBg} flex items-center justify-center`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <p className="text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {card.value}
                  </p>
                  {card.trend && (
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md tabular-nums">
                      {card.trend}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 truncate">
                  {card.sub}
                </p>
              </Link>
            </motion.div>
          );
        })}
      </section>

      {/* Primary Analytics Row: Employee Growth Line + Department Donut */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Employee Growth Trajectory
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cumulative workforce expansion and monthly hiring additions
              </p>
            </div>
            <Link to="/reports" className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
              <span>Full Report</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={cumulativeGrowthSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="headcount"
                  name="Total Headcount"
                  stroke="#4F46E5"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#4F46E5' }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="hires"
                  name="Monthly Hires"
                  stroke="#7C3AED"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={{ r: 3, fill: '#7C3AED' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Department Distribution
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Workforce allocation across {metrics.departmentCount} departments
              </p>
            </div>
            <Link to="/departments" className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
              Manage
            </Link>
          </div>
          <div className="h-64 w-full grid grid-cols-1 sm:grid-cols-2 items-center gap-2">
            <div className="h-56 relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.departmentDistribution}
                    dataKey="headcount"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {data.departmentDistribution.map((entry, idx) => (
                      <Cell key={entry.id} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {metrics.totalEmployees}
                </span>
                <span className="text-[11px] text-slate-500">Staff</span>
              </div>
            </div>
            <div className="space-y-2 pr-2">
              {data.departmentDistribution.map((dept, idx) => (
                <div key={dept.id} className="flex items-center justify-between text-xs gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                    />
                    <span className="truncate text-slate-700 dark:text-slate-300">{dept.name}</span>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {dept.headcount}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Secondary Analytics Row: Attendance Bar Chart + Leave Statistics */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                10-Day Attendance Analytics
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Daily present, late arrival, and away distribution
              </p>
            </div>
            <Link to="/attendance" className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
              Attendance Log
            </Link>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.attendanceTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => String(v).slice(5)} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="present" name="Present" stackId="a" fill="#4F46E5" radius={[0, 0, 0, 0]} />
                <Bar dataKey="late" name="Late" stackId="a" fill="#F59E0B" />
                <Bar dataKey="away" name="Absent / Leave" stackId="a" fill="#F43F5E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Leave Statistics</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Requested days across categories</p>
              </div>
              <Link to="/leaves" className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
                Leave Queue
              </Link>
            </div>
            <div className="space-y-4 mt-2">
              {leaveCategoryStats.map((item) => {
                const maxDays = Math.max(10, ...leaveCategoryStats.map((s) => s.total));
                const pct = Math.min(100, Math.round((item.total / maxDays) * 100));
                return (
                  <div key={item.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{item.category}</span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {item.approved} approved · {item.pending} pending
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Total Requests Tracked</span>
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {allLeaves.length} request(s)
            </span>
          </div>
        </div>
      </section>

      {/* Bottom Row: Activity Timeline + Upcoming Birthdays & Anniversaries */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recent Activities Timeline</h3>
            <Link to="/audit-logs" className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
              View Audit Trail
            </Link>
          </div>
          <div className="p-5 space-y-4">
            {data.recentAuditLogs.map((log, idx) => (
              <div key={log.id} className="relative flex gap-3.5">
                {idx < data.recentAuditLogs.length - 1 && (
                  <span className="absolute left-[7px] top-5 bottom-[-18px] w-px bg-slate-200 dark:bg-slate-800" />
                )}
                <span className="mt-1.5 w-3.5 h-3.5 rounded-full border-2 border-indigo-600 bg-white dark:bg-slate-900 shrink-0 z-10" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-900 dark:text-slate-100 leading-snug">
                    {log.summary}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {log.actor_email} · {log.action} · {formatDateShort(log.created_at)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Upcoming Birthdays &amp; Work Anniversaries
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Next team celebrations on the calendar
              </p>
            </div>
            <Link to="/employees" className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
              Directory
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {upcomingMilestones.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-slate-500">
                No upcoming dates recorded yet.
              </div>
            ) : (
              upcomingMilestones.map((item) => (
                <div key={item.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={item.employee.avatar_url} name={item.employee.full_name} size="sm" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.employee.full_name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                        {item.type === 'BIRTHDAY' ? (
                          <>
                            <Cake className="w-3 h-3 text-violet-500 shrink-0" />
                            <span>Birthday · {item.dateLabel}</span>
                          </>
                        ) : (
                          <>
                            <Award className="w-3 h-3 text-indigo-500 shrink-0" />
                            <span>{item.years}-Year Anniversary · {item.dateLabel}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg shrink-0">
                    {item.daysUntil === 0 ? 'Today' : `In ${item.daysUntil}d`}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
