import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Plus, Check, X, CalendarDays, Clock, LayoutGrid, History } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../services/api';
import { Avatar } from '../components/ui/Avatar';
import { StatusIndicator } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { TableSkeleton } from '../components/ui/TableSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { formatDateShort } from '../utils/formatters';
import type { LeaveBalance, LeaveCategory, LeaveRequest } from '../types';

const CATEGORY_COLORS: Record<LeaveCategory, string> = {
  CASUAL: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300',
  SICK: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
  EARNED: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  UNPAID: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export function LeavesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isPrivileged = user?.role === 'ADMIN' || user?.role === 'HR';

  const [viewMode, setViewMode] = useState<'cards' | 'timeline'>('cards');
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [myBalance, setMyBalance] = useState<LeaveBalance | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [applyOpen, setApplyOpen] = useState(false);
  const todayStr = new Date().toISOString().slice(0, 10);
  const [applyForm, setApplyForm] = useState({
    category: 'CASUAL' as LeaveCategory,
    start_date: todayStr,
    end_date: todayStr,
    reason: '',
  });
  const [applyError, setApplyError] = useState('');

  const [reviewTarget, setReviewTarget] = useState<{ leave: LeaveRequest; decision: 'APPROVED' | 'REJECTED' } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, balRes] = await Promise.all([
        api.get<{ data: LeaveRequest[] }>('/leaves', {
          params: { status: statusFilter, category: categoryFilter },
        }),
        user?.employeeId
          ? api.get<{ data: LeaveBalance | null }>('/leaves/balances', {
              params: { employeeId: user.employeeId },
            })
          : Promise.resolve({ data: { data: null } }),
      ]);
      setLeaves(listRes.data.data);
      setMyBalance(balRes.data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter, user?.employeeId, showToast]);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const requestedDaysPreview = useMemo(() => {
    if (!applyForm.start_date || !applyForm.end_date) return 1;
    const start = new Date(applyForm.start_date);
    const end = new Date(applyForm.end_date);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
    return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  }, [applyForm.start_date, applyForm.end_date]);

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApplyError('');
    if (!applyForm.reason.trim()) {
      setApplyError('Please provide a brief reason for your leave request.');
      return;
    }
    try {
      await api.post('/leaves', applyForm);
      showToast('Leave request submitted for approval.');
      setApplyOpen(false);
      setApplyForm({ category: 'CASUAL', start_date: todayStr, end_date: todayStr, reason: '' });
      await loadLeaves();
    } catch (err) {
      setApplyError(getApiErrorMessage(err));
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    try {
      await api.patch(`/leaves/${reviewTarget.leave.id}/review`, {
        decision: reviewTarget.decision,
        review_notes: reviewNotes,
      });
      showToast(`Leave request ${reviewTarget.decision.toLowerCase()}.`);
      setReviewTarget(null);
      setReviewNotes('');
      await loadLeaves();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleCancelLeave = async (id: number) => {
    try {
      await api.patch(`/leaves/${id}/cancel`);
      showToast('Leave request cancelled.');
      await loadLeaves();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Leave & Time-Off Requests</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Monitor annual leave allowances, submit time-off requests, and streamline manager approvals.
          </p>
        </div>
        {user?.employeeId && (
          <button
            type="button"
            onClick={() => { setApplyError(''); setApplyOpen(true); }}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-4 py-2.5 text-sm font-medium hover:from-indigo-500 hover:to-violet-500 shadow-sm shadow-indigo-600/20 whitespace-nowrap shrink-0 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Apply for Leave</span>
          </button>
        )}
      </div>

      {/* Personal Leave Balance Progress Cards */}
      {myBalance && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Casual Leave',
              remaining: myBalance.casual_total - myBalance.casual_used,
              total: myBalance.casual_total,
              used: myBalance.casual_used,
              barColor: 'bg-indigo-500',
              textColor: 'text-indigo-600 dark:text-indigo-400',
            },
            {
              label: 'Sick Leave',
              remaining: myBalance.sick_total - myBalance.sick_used,
              total: myBalance.sick_total,
              used: myBalance.sick_used,
              barColor: 'bg-rose-500',
              textColor: 'text-rose-600 dark:text-rose-400',
            },
            {
              label: 'Earned Leave',
              remaining: myBalance.earned_total - myBalance.earned_used,
              total: myBalance.earned_total,
              used: myBalance.earned_used,
              barColor: 'bg-emerald-500',
              textColor: 'text-emerald-600 dark:text-emerald-400',
            },
          ].map((bal, idx) => {
            const pct = bal.total > 0 ? Math.min(100, Math.round((bal.used / bal.total) * 100)) : 0;
            return (
              <motion.div
                key={bal.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.05 }}
                className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-500 dark:text-slate-400">{bal.label}</span>
                  <span className={`font-mono font-semibold tabular-nums ${bal.textColor}`}>
                    {bal.remaining} / {bal.total} left
                  </span>
                </div>
                <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                  {bal.remaining} <span className="text-xs font-normal text-slate-400">days available</span>
                </p>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 mt-3 overflow-hidden">
                  <div className={`h-full rounded-full ${bal.barColor} transition-all`} style={{ width: `${pct}%` }} />
                </div>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5 tabular-nums">{bal.used} day(s) used this year</p>
              </motion.div>
            );
          })}

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.15 }}
            className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-500 dark:text-slate-400">Unpaid Leave</span>
              <span className="font-mono text-slate-400">YTD</span>
            </div>
            <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {myBalance.unpaid_used} <span className="text-xs font-normal text-slate-400">days taken</span>
            </p>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 mt-3 overflow-hidden">
              <div
                className="h-full rounded-full bg-violet-500 transition-all"
                style={{ width: `${Math.min(100, myBalance.unpaid_used * 10)}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5">Recorded unpaid time off</p>
          </motion.div>
        </section>
      )}

      {/* Filters & View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by leave status"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by leave category"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium"
          >
            <option value="">All Categories</option>
            <option value="CASUAL">Casual</option>
            <option value="SICK">Sick</option>
            <option value="EARNED">Earned</option>
            <option value="UNPAID">Unpaid</option>
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
              viewMode === 'cards' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Request Cards</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('timeline')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
              viewMode === 'timeline' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>History Timeline</span>
          </button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <TableSkeleton rows={5} cols={6} />
      ) : leaves.length === 0 ? (
        <EmptyState
          title="No leave requests"
          description="No leave requests match your current filter selection."
        />
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {leaves.map((l, idx) => (
            <motion.div
              key={l.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: Math.min(idx * 0.03, 0.2) }}
              whileHover={{ y: -2 }}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-md transition-all"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={l.avatar_url} name={l.full_name || 'Employee'} size="md" />
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{l.full_name}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{l.department_name}</p>
                    </div>
                  </div>
                  <StatusIndicator status={l.status} />
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 text-xs">
                  <span className={`px-2 py-0.5 rounded-md font-semibold ${CATEGORY_COLORS[l.category]}`}>
                    {l.category}
                  </span>
                  <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                    <CalendarDays className="w-3.5 h-3.5 text-indigo-500" />
                    <span>{formatDateShort(l.start_date)} – {formatDateShort(l.end_date)}</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">({l.total_days}d)</span>
                  </div>
                </div>

                <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50/70 dark:bg-slate-950/60 rounded-xl p-3">
                  {l.reason}
                </p>

                {l.review_notes && (
                  <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 italic">
                    Reviewer note: {l.review_notes}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] text-slate-400 tabular-nums">
                  Submitted {formatDateShort(l.created_at)}
                </span>
                <div className="flex items-center gap-1.5">
                  {isPrivileged && l.status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        onClick={() => { setReviewNotes(''); setReviewTarget({ leave: l, decision: 'APPROVED' }); }}
                        title="Approve Leave"
                        aria-label="Approve Leave"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-500 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setReviewNotes(''); setReviewTarget({ leave: l, decision: 'REJECTED' }); }}
                        title="Reject Leave"
                        aria-label="Reject Leave"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-medium hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}
                  {l.status === 'PENDING' && l.employee_id === user?.employeeId && (
                    <button
                      type="button"
                      onClick={() => handleCancelLeave(l.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-slate-200 dark:before:bg-slate-800">
            {leaves.map((l) => {
              const dotColor =
                l.status === 'APPROVED'
                  ? 'bg-emerald-500'
                  : l.status === 'REJECTED'
                  ? 'bg-rose-500'
                  : l.status === 'PENDING'
                  ? 'bg-amber-500'
                  : 'bg-slate-400';

              return (
                <div key={l.id} className="relative">
                  <span className={`absolute -left-[19px] top-1.5 w-3 h-3 rounded-full ring-4 ring-white dark:ring-slate-900 ${dotColor}`} />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
                    <div className="flex items-center gap-2.5">
                      <Avatar src={l.avatar_url} name={l.full_name || 'Employee'} size="sm" />
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {l.full_name}{' '}
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            requested {l.total_days} day(s) of {l.category.toLowerCase()} leave
                          </span>
                        </p>
                        <p className="text-xs font-mono text-slate-400 tabular-nums">
                          {formatDateShort(l.start_date)} – {formatDateShort(l.end_date)} · {l.department_name}
                        </p>
                      </div>
                    </div>
                    <StatusIndicator status={l.status} />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-2">{l.reason}</p>
                  {l.reviewed_at && (
                    <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      <span>
                        Reviewed by {l.reviewed_by_email || 'HR'} on {formatDateShort(l.reviewed_at)}
                        {l.review_notes ? ` — "${l.review_notes}"` : ''}
                      </span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Apply Leave Modal */}
      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Apply for Leave"
        subtitle="Submit time-off dates and context for manager approval."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleApplySubmit} className="space-y-4">
          {applyError && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              {applyError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Leave Category *</label>
            <select
              value={applyForm.category}
              onChange={(e) => setApplyForm({ ...applyForm, category: e.target.value as LeaveCategory })}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
            >
              <option value="CASUAL">Casual Leave</option>
              <option value="SICK">Sick Leave</option>
              <option value="EARNED">Earned Leave</option>
              <option value="UNPAID">Unpaid Leave</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Start Date *</label>
              <input
                type="date"
                required
                value={applyForm.start_date}
                onChange={(e) => setApplyForm({ ...applyForm, start_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">End Date *</label>
              <input
                type="date"
                required
                value={applyForm.end_date}
                onChange={(e) => setApplyForm({ ...applyForm, end_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            </div>
          </div>
          <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 px-3.5 py-2 text-xs text-indigo-700 dark:text-indigo-300 flex items-center justify-between">
            <span>Estimated Duration</span>
            <span className="font-mono font-bold tabular-nums">{requestedDaysPreview} day(s)</span>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Reason *</label>
            <textarea
              required
              rows={3}
              value={applyForm.reason}
              onChange={(e) => setApplyForm({ ...applyForm, reason: e.target.value })}
              placeholder="Provide context for your manager / HR team..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setApplyOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium hover:from-indigo-500 hover:to-violet-500">
              Submit Request
            </button>
          </div>
        </form>
      </Modal>

      {/* Review Decision Modal */}
      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={reviewTarget ? `${reviewTarget.decision === 'APPROVED' ? 'Approve' : 'Reject'} Leave Request` : ''}
        maxWidthClass="max-w-md"
      >
        {reviewTarget && (
          <form onSubmit={handleReviewSubmit} className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {reviewTarget.decision === 'APPROVED' ? 'Approve' : 'Reject'} <strong>{reviewTarget.leave.total_days} day(s)</strong> of {reviewTarget.leave.category} leave for <strong>{reviewTarget.leave.full_name}</strong>?
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Review Notes (optional)</label>
              <textarea
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Add approval or handoff notes..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setReviewTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800">
                Cancel
              </button>
              <button
                type="submit"
                className={`px-4 py-2 rounded-xl text-white text-sm font-medium ${
                  reviewTarget.decision === 'APPROVED' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                Confirm {reviewTarget.decision === 'APPROVED' ? 'Approval' : 'Rejection'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
