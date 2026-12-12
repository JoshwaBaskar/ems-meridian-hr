import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, Search } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../services/api';
import { TableSkeleton } from '../components/ui/TableSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { formatDateShort } from '../utils/formatters';
import type { AuditLog } from '../types';

export function AuditLogsPage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [entityFilter, setEntityFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ data: AuditLog[] }>('/audit-logs', {
        params: { entityType: entityFilter, limit: 100 },
      });
      setLogs(data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [entityFilter, showToast]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filteredLogs = searchQuery.trim()
    ? logs.filter((l) => {
        const q = searchQuery.toLowerCase();
        return (
          l.actor_email.toLowerCase().includes(q) ||
          l.action.toLowerCase().includes(q) ||
          l.summary.toLowerCase().includes(q)
        );
      })
    : logs;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Security Audit Trail</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Immutable ledger of authentication events, RBAC updates, payroll runs, and HR mutations.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter actor or summary..."
              className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
            />
          </div>
          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            aria-label="Filter by entity type"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium w-fit"
          >
            <option value="">All Entities</option>
            <option value="USER">User Accounts</option>
            <option value="EMPLOYEE">Employees</option>
            <option value="DEPARTMENT">Departments</option>
            <option value="ATTENDANCE">Attendance</option>
            <option value="LEAVE">Leaves</option>
            <option value="PAYROLL">Payroll</option>
          </select>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={8} cols={5} />
      ) : filteredLogs.length === 0 ? (
        <EmptyState title="No audit events match" description="Try clearing the search query or selecting all entities." />
      ) : (
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 text-slate-500 font-semibold">
                  <th className="py-3.5 px-4">Timestamp</th>
                  <th className="py-3.5 px-4">Actor</th>
                  <th className="py-3.5 px-4">Action</th>
                  <th className="py-3.5 px-4">Entity</th>
                  <th className="py-3.5 px-4">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap text-slate-500">
                      {formatDateShort(log.created_at)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{log.actor_email}</span>
                      <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        {log.actor_role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md font-mono font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-500 dark:text-slate-400">
                      {log.entity_type} #{log.entity_id}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
