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
import {
  LogIn,
  LogOut,
  Plus,
  Calendar as CalendarIcon,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../services/api';
import { Avatar } from '../components/ui/Avatar';
import { StatusIndicator } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { TableSkeleton } from '../components/ui/TableSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { formatDateShort } from '../utils/formatters';
import type { AttendanceRecord, AttendanceStatus, Department, EmployeeSummary } from '../types';

interface MonthlyReportRow {
  employee_id: number;
  employee_code: string;
  full_name: string;
  department_name: string;
  present_days: number;
  late_days: number;
  absent_days: number;
  leave_days: number;
  total_hours: number;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function AttendancePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isPrivileged = user?.role === 'ADMIN' || user?.role === 'HR';

  const [tab, setTab] = useState<'calendar' | 'logs' | 'monthly'>('calendar');
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [todaySummary, setTodaySummary] = useState<{
    totalActive: number;
    present: number;
    late: number;
    absent: number;
    onLeave: number;
  } | null>(null);

  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [calendarRecords, setCalendarRecords] = useState<AttendanceRecord[]>([]);
  const [monthlyRows, setMonthlyRows] = useState<MonthlyReportRow[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const now = new Date();
  const [calMonth, setCalMonth] = useState(now.getMonth()); // 0-indexed
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calEmployeeFilter, setCalEmployeeFilter] = useState('');
  const [selectedDay, setSelectedDay] = useState<string>(now.toISOString().slice(0, 10));

  const [reportMonth, setReportMonth] = useState(now.getMonth() + 1);
  const [reportYear, setReportYear] = useState(now.getFullYear());

  const [markModalOpen, setMarkModalOpen] = useState(false);
  const [markForm, setMarkForm] = useState({
    employee_id: '',
    work_date: now.toISOString().slice(0, 10),
    check_in: '09:00',
    check_out: '17:30',
    status: 'PRESENT' as AttendanceStatus,
    notes: '',
  });

  const loadToday = useCallback(async () => {
    try {
      const { data } = await api.get<{
        myRecord: AttendanceRecord | null;
        summary: typeof todaySummary;
      }>('/attendance/today');
      setTodayRecord(data.myRecord);
      setTodaySummary(data.summary);
    } catch {
      // handled in main load
    }
  }, []);

  const loadCalendarMonth = useCallback(async () => {
    setLoading(true);
    try {
      const firstDay = new Date(calYear, calMonth, 1).toISOString().slice(0, 10);
      const lastDay = new Date(calYear, calMonth + 1, 0).toISOString().slice(0, 10);
      const { data } = await api.get<{ data: AttendanceRecord[] }>('/attendance', {
        params: {
          startDate: firstDay,
          endDate: lastDay,
          employeeId: calEmployeeFilter || undefined,
          limit: 500,
        },
      });
      setCalendarRecords(data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [calMonth, calYear, calEmployeeFilter, showToast]);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ data: AttendanceRecord[] }>('/attendance', {
        params: {
          status: statusFilter,
          departmentId: deptFilter,
          startDate,
          endDate,
          limit: 100,
        },
      });
      setRecords(data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, deptFilter, startDate, endDate, showToast]);

  const loadMonthlyReport = useCallback(async () => {
    if (!isPrivileged) return;
    setLoading(true);
    try {
      const { data } = await api.get<{ data: MonthlyReportRow[] }>('/attendance/monthly-report', {
        params: { month: reportMonth, year: reportYear },
      });
      setMonthlyRows(data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [isPrivileged, reportMonth, reportYear, showToast]);

  useEffect(() => {
    loadToday();
    if (isPrivileged) {
      Promise.all([
        api.get<{ data: Department[] }>('/departments'),
        api.get<{ data: EmployeeSummary[] }>('/employees?limit=100'),
      ]).then(([dRes, eRes]) => {
        setDepartments(dRes.data.data);
        setEmployees(eRes.data.data);
        if (eRes.data.data[0]) {
          setMarkForm((f) => ({ ...f, employee_id: String(eRes.data.data[0].id) }));
        }
      });
    }
  }, [isPrivileged, loadToday]);

  useEffect(() => {
    if (tab === 'calendar') loadCalendarMonth();
    else if (tab === 'logs') loadLogs();
    else loadMonthlyReport();
  }, [tab, loadCalendarMonth, loadLogs, loadMonthlyReport]);

  const handleCheckIn = async () => {
    try {
      await api.post('/attendance/check-in');
      showToast('Checked in for today.');
      await Promise.all([loadToday(), loadCalendarMonth(), loadLogs()]);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleCheckOut = async () => {
    try {
      await api.post('/attendance/check-out');
      showToast('Checked out and working hours saved.');
      await Promise.all([loadToday(), loadCalendarMonth(), loadLogs()]);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleMarkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/attendance/mark', {
        ...markForm,
        employee_id: Number(markForm.employee_id),
        check_in: markForm.status === 'ABSENT' || markForm.status === 'ON_LEAVE' ? null : markForm.check_in,
        check_out: markForm.status === 'ABSENT' || markForm.status === 'ON_LEAVE' ? null : markForm.check_out,
      });
      showToast('Attendance entry saved.');
      setMarkModalOpen(false);
      await Promise.all([loadToday(), loadCalendarMonth(), loadLogs(), loadMonthlyReport()]);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(calYear, calMonth, 1).getDay();
    const totalDays = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: { dateStr: string | null; dayNum: number | null }[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ dateStr: null, dayNum: null });
    }
    for (let d = 1; d <= totalDays; d++) {
      const mStr = String(calMonth + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      cells.push({ dateStr: `${calYear}-${mStr}-${dStr}`, dayNum: d });
    }
    return cells;
  }, [calMonth, calYear]);

  const recordsByDate = useMemo(() => {
    const map = new Map<string, AttendanceRecord[]>();
    for (const r of calendarRecords) {
      const list = map.get(r.work_date) || [];
      list.push(r);
      map.set(r.work_date, list);
    }
    return map;
  }, [calendarRecords]);

  const monthlyChartSeries = useMemo(() => {
    const days = Array.from(recordsByDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateStr, dayRecs]) => {
        const present = dayRecs.filter((r) => r.status === 'PRESENT').length;
        const late = dayRecs.filter((r) => r.status === 'LATE' || r.status === 'HALF_DAY').length;
        const absent = dayRecs.filter((r) => r.status === 'ABSENT').length;
        const onLeave = dayRecs.filter((r) => r.status === 'ON_LEAVE').length;
        return {
          day: dateStr.slice(8),
          Present: present,
          Late: late,
          Absent: absent,
          Leave: onLeave,
        };
      });
    return days;
  }, [recordsByDate]);

  const selectedDayRecords = recordsByDate.get(selectedDay) || [];

  const shiftMonth = (delta: number) => {
    const next = new Date(calYear, calMonth + delta, 1);
    setCalMonth(next.getMonth());
    setCalYear(next.getFullYear());
  };

  return (
    <div className="space-y-6">
      {/* Check-in / Check-out Hero Card */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-gradient-to-br from-white via-white to-indigo-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/20 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-indigo-600/20">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Attendance & Time Tracking</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {todayRecord?.check_in
                ? `Today's punch: In at ${todayRecord.check_in}${todayRecord.check_out ? `, Out at ${todayRecord.check_out} (${todayRecord.working_hours.toFixed(2)}h logged)` : ' · Currently clocked in'}`
                : 'No check-in recorded yet for today.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {user?.employeeId && !todayRecord?.check_in && (
            <button
              type="button"
              onClick={handleCheckIn}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-4 py-2.5 text-sm font-medium hover:from-indigo-500 hover:to-violet-500 shadow-sm shadow-indigo-600/20 whitespace-nowrap transition-all"
            >
              <LogIn className="w-4 h-4" />
              <span>Check In</span>
            </button>
          )}
          {user?.employeeId && todayRecord?.check_in && !todayRecord?.check_out && (
            <button
              type="button"
              onClick={handleCheckOut}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white px-4 py-2.5 text-sm font-medium hover:bg-slate-800 whitespace-nowrap transition-all"
            >
              <LogOut className="w-4 h-4" />
              <span>Check Out</span>
            </button>
          )}
          {isPrivileged && (
            <button
              type="button"
              onClick={() => setMarkModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Mark / Adjust Attendance</span>
            </button>
          )}
        </div>
      </section>

      {/* HR/Admin Today Summary */}
      {isPrivileged && todaySummary && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'On Time Today',
              value: todaySummary.present ?? 0,
              Icon: CheckCircle2,
              textColor: 'text-emerald-600 dark:text-emerald-400',
              tint: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400',
            },
            {
              label: 'Late Arrivals',
              value: todaySummary.late ?? 0,
              Icon: AlertTriangle,
              textColor: 'text-amber-600 dark:text-amber-400',
              tint: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400',
            },
            {
              label: 'Absent',
              value: todaySummary.absent ?? 0,
              Icon: XCircle,
              textColor: 'text-rose-600 dark:text-rose-400',
              tint: 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400',
            },
            {
              label: 'On Approved Leave',
              value: todaySummary.onLeave ?? 0,
              Icon: CalendarOff,
              textColor: 'text-violet-600 dark:text-violet-400',
              tint: 'bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400',
            },
          ].map((kpi, idx) => {
            const Icon = kpi.Icon;
            return (
              <motion.div
                key={kpi.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.05 }}
                className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
                    <p className={`text-2xl font-bold tabular-nums mt-1 ${kpi.textColor}`}>{kpi.value}</p>
                  </div>
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${kpi.tint}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </section>
      )}

      {/* Navigation Tabs + Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setTab('calendar')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
              tab === 'calendar' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Calendar & Analytics
          </button>
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
              tab === 'logs' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Attendance Logs
          </button>
          {isPrivileged && (
            <button
              type="button"
              onClick={() => setTab('monthly')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                tab === 'monthly' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Monthly Report
            </button>
          )}
        </div>

        {tab === 'calendar' && (
          <div className="flex flex-wrap items-center gap-2">
            {isPrivileged && (
              <select
                value={calEmployeeFilter}
                onChange={(e) => setCalEmployeeFilter(e.target.value)}
                aria-label="Filter calendar by employee"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
              >
                <option value="">All Employees (Org Overview)</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>{e.full_name} ({e.employee_code})</option>
                ))}
              </select>
            )}
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-semibold min-w-28 text-center text-slate-900 dark:text-slate-100">
                {new Date(calYear, calMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {tab === 'logs' && (
          <div className="flex flex-wrap items-center gap-2">
            {isPrivileged && (
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            )}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="PRESENT">Present</option>
              <option value="LATE">Late</option>
              <option value="ABSENT">Absent</option>
              <option value="ON_LEAVE">On Leave</option>
            </select>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="Start date"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="End date"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
            />
          </div>
        )}

        {tab === 'monthly' && (
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-indigo-500" />
            <select
              value={reportMonth}
              onChange={(e) => setReportMonth(Number(e.target.value))}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
            >
              {Array.from({ length: 12 }).map((_, i) => (
                <option key={i + 1} value={i + 1}>
                  {new Date(2026, i, 1).toLocaleDateString('en-US', { month: 'long' })}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={reportYear}
              onChange={(e) => setReportYear(Number(e.target.value))}
              className="w-24 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono"
            />
          </div>
        )}
      </div>

      {/* Main Content */}
      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : tab === 'calendar' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Monthly Calendar Grid */}
            <div className="xl:col-span-8 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Monthly Attendance Calendar</h3>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />Present</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" />Late</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" />Absent</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-violet-500" />Leave</span>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2 mb-2">
                {WEEKDAYS.map((wd) => (
                  <div key={wd} className="text-center text-[11px] font-semibold text-slate-400 dark:text-slate-500 py-1">
                    {wd}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-2">
                {calendarDays.map((cell, idx) => {
                  if (!cell.dateStr || cell.dayNum === null) {
                    return <div key={`empty-${idx}`} className="h-20 rounded-xl bg-slate-50/40 dark:bg-slate-950/30" />;
                  }
                  const dayRecs = recordsByDate.get(cell.dateStr) || [];
                  const present = dayRecs.filter((r) => r.status === 'PRESENT').length;
                  const late = dayRecs.filter((r) => r.status === 'LATE' || r.status === 'HALF_DAY').length;
                  const absent = dayRecs.filter((r) => r.status === 'ABSENT').length;
                  const leave = dayRecs.filter((r) => r.status === 'ON_LEAVE').length;
                  const isSelected = selectedDay === cell.dateStr;

                  let tileBg = 'bg-slate-50/60 dark:bg-slate-950/40 border-slate-200/70 dark:border-slate-800';
                  if (dayRecs.length === 1) {
                    const st = dayRecs[0].status;
                    if (st === 'PRESENT') tileBg = 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-900/60';
                    else if (st === 'LATE' || st === 'HALF_DAY') tileBg = 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-900/60';
                    else if (st === 'ABSENT') tileBg = 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200/80 dark:border-rose-900/60';
                    else if (st === 'ON_LEAVE') tileBg = 'bg-violet-50/80 dark:bg-violet-950/30 border-violet-200/80 dark:border-violet-900/60';
                  } else if (dayRecs.length > 1) {
                    tileBg = 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800';
                  }

                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      onClick={() => setSelectedDay(cell.dateStr!)}
                      className={`h-20 rounded-xl border p-2 text-left flex flex-col justify-between transition-all hover:border-indigo-400 dark:hover:border-indigo-600 ${tileBg} ${
                        isSelected ? 'ring-2 ring-indigo-500 border-indigo-500' : ''
                      }`}
                    >
                      <span className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                        {cell.dayNum}
                      </span>
                      {dayRecs.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {present > 0 && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 tabular-nums">
                              {dayRecs.length === 1 ? 'P' : present}
                            </span>
                          )}
                          {late > 0 && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 tabular-nums">
                              {dayRecs.length === 1 ? 'L' : late}
                            </span>
                          )}
                          {absent > 0 && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-rose-500/15 text-rose-700 dark:text-rose-300 tabular-nums">
                              {dayRecs.length === 1 ? 'A' : absent}
                            </span>
                          )}
                          {leave > 0 && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-violet-500/15 text-violet-700 dark:text-violet-300 tabular-nums">
                              {dayRecs.length === 1 ? 'LV' : leave}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Day Inspector */}
            <div className="xl:col-span-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Day Log Details</h3>
                  <p className="text-xs font-mono text-indigo-600 dark:text-indigo-400 mt-0.5">{formatDateShort(selectedDay)}</p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {selectedDayRecords.length} record(s)
                </span>
              </div>

              <div className="mt-4 space-y-2.5 flex-1 overflow-y-auto max-h-[380px] pr-1">
                {selectedDayRecords.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400 dark:text-slate-500">
                    No attendance logs recorded for {formatDateShort(selectedDay)}.
                  </div>
                ) : (
                  selectedDayRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-xl bg-slate-50/70 dark:bg-slate-950/60 p-3 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar src={rec.avatar_url} name={rec.full_name || 'Employee'} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{rec.full_name}</p>
                          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                            {rec.check_in || '--:--'} → {rec.check_out || '--:--'} ({rec.working_hours.toFixed(1)}h)
                          </p>
                        </div>
                      </div>
                      <StatusIndicator status={rec.status} />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Monthly Attendance Chart */}
          {monthlyChartSeries.length > 0 && (
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Monthly Attendance Trend</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Daily breakdown of check-in punctuality and absences</p>
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyChartSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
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
                    <Bar dataKey="Present" stackId="a" fill="#10B981" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="Late" stackId="a" fill="#F59E0B" />
                    <Bar dataKey="Leave" stackId="a" fill="#7C3AED" />
                    <Bar dataKey="Absent" stackId="a" fill="#F43F5E" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      ) : tab === 'logs' ? (
        records.length === 0 ? (
          <EmptyState
            title="No attendance logs found"
            description="No attendance entries match the selected filters."
          />
        ) : (
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Employee</th>
                    <th className="py-3.5 px-4">Department</th>
                    <th className="py-3.5 px-4">Check In</th>
                    <th className="py-3.5 px-4">Check Out</th>
                    <th className="py-3.5 px-4 text-right">Hours</th>
                    <th className="py-3.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {records.map((rec) => (
                    <tr key={rec.id} className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4 text-xs font-mono tabular-nums whitespace-nowrap">{formatDateShort(rec.work_date)}</td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <Avatar src={rec.avatar_url} name={rec.full_name || 'Employee'} size="sm" />
                          <div>
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{rec.full_name}</p>
                            <p className="text-[11px] font-mono text-slate-400">{rec.employee_code}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">{rec.department_name}</td>
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums">{rec.check_in || '—'}</td>
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums">{rec.check_out || '—'}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold tabular-nums">{rec.working_hours.toFixed(2)}h</td>
                      <td className="py-3.5 px-4"><StatusIndicator status={rec.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div className="space-y-6">
          {monthlyRows.length > 0 && (
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">Hours Logged by Employee</h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyRows.slice(0, 12).map((r) => ({ name: r.full_name.split(' ')[0], Hours: r.total_hours, Present: r.present_days }))}>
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
                    <Bar dataKey="Hours" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3.5 px-4">Employee</th>
                    <th className="py-3.5 px-4">Department</th>
                    <th className="py-3.5 px-4 text-right">Present</th>
                    <th className="py-3.5 px-4 text-right">Late</th>
                    <th className="py-3.5 px-4 text-right">Absent</th>
                    <th className="py-3.5 px-4 text-right">On Leave</th>
                    <th className="py-3.5 px-4 text-right">Total Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {monthlyRows.map((row) => (
                    <tr key={row.employee_id} className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{row.full_name}</p>
                        <p className="text-[11px] font-mono text-slate-400">{row.employee_code}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">{row.department_name}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">{row.present_days}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-amber-600 dark:text-amber-400">{row.late_days}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-rose-600 dark:text-rose-400">{row.absent_days}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-violet-600 dark:text-violet-400">{row.leave_days}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">{row.total_hours.toFixed(2)}h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Manual Mark Attendance Modal */}
      <Modal
        open={markModalOpen}
        onClose={() => setMarkModalOpen(false)}
        title="Mark / Correct Attendance"
        subtitle="Record or adjust an employee's shift attendance."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleMarkSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Employee *</label>
            <select
              required
              value={markForm.employee_id}
              onChange={(e) => setMarkForm({ ...markForm, employee_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
            >
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.full_name} ({e.employee_code})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Work Date *</label>
              <input
                type="date"
                required
                value={markForm.work_date}
                onChange={(e) => setMarkForm({ ...markForm, work_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Status *</label>
              <select
                value={markForm.status}
                onChange={(e) => setMarkForm({ ...markForm, status: e.target.value as AttendanceStatus })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              >
                <option value="PRESENT">Present</option>
                <option value="LATE">Late</option>
                <option value="HALF_DAY">Half Day</option>
                <option value="ABSENT">Absent</option>
                <option value="ON_LEAVE">On Leave</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Check In</label>
              <input
                type="time"
                value={markForm.check_in}
                onChange={(e) => setMarkForm({ ...markForm, check_in: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Check Out</label>
              <input
                type="time"
                value={markForm.check_out}
                onChange={(e) => setMarkForm({ ...markForm, check_out: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Notes</label>
            <input
              type="text"
              value={markForm.notes}
              onChange={(e) => setMarkForm({ ...markForm, notes: e.target.value })}
              placeholder="Optional HR adjustment note..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setMarkModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium hover:from-indigo-500 hover:to-violet-500">
              Save Record
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
