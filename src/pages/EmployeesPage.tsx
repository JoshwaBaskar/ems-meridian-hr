import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Search,
  Plus,
  Eye,
  Pencil,
  Trash2,
  Upload,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  LayoutGrid,
  List,
  Mail,
  Building2,
  Calendar,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../services/api';
import { Avatar } from '../components/ui/Avatar';
import { StatusIndicator } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { TableSkeleton } from '../components/ui/TableSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { formatCurrency, formatDateShort } from '../utils/formatters';
import type { Department, Designation, EmployeeStatus, EmployeeSummary, EmploymentType } from '../types';

interface EmployeeFormState {
  employee_code: string;
  full_name: string;
  email: string;
  phone: string;
  address: string;
  date_of_birth: string;
  gender: string;
  department_id: string;
  designation_id: string;
  joining_date: string;
  employment_type: EmploymentType;
  base_salary: string;
  reporting_manager_id: string;
  status: EmployeeStatus;
  createUserAccount: boolean;
  userRole: 'EMPLOYEE' | 'HR' | 'ADMIN';
  initialPassword: string;
}

const DEFAULT_FORM: EmployeeFormState = {
  employee_code: '',
  full_name: '',
  email: '',
  phone: '',
  address: '',
  date_of_birth: '',
  gender: 'Prefer not to say',
  department_id: '',
  designation_id: '',
  joining_date: new Date().toISOString().slice(0, 10),
  employment_type: 'FULL_TIME',
  base_salary: '95000',
  reporting_manager_id: '',
  status: 'ACTIVE',
  createUserAccount: true,
  userRole: 'EMPLOYEE',
  initialPassword: '',
};

export function EmployeesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const canManage = user?.role === 'ADMIN' || user?.role === 'HR';
  const canDelete = user?.role === 'ADMIN';

  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [allManagers, setAllManagers] = useState<EmployeeSummary[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [desigFilter, setDesigFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('employee_code');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [formStep, setFormStep] = useState<1 | 2 | 3>(1);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<EmployeeFormState>(DEFAULT_FORM);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [pendingAvatarPreview, setPendingAvatarPreview] = useState<string>('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [viewEmployee, setViewEmployee] = useState<EmployeeSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EmployeeSummary | null>(null);
  const [uploadingAvatarId, setUploadingAvatarId] = useState<number | null>(null);

  const loadMetadata = useCallback(async () => {
    try {
      const [deptRes, desigRes, mgrRes] = await Promise.all([
        api.get<{ data: Department[] }>('/departments'),
        api.get<{ data: Designation[] }>('/designations'),
        api.get<{ data: EmployeeSummary[] }>('/employees?limit=100'),
      ]);
      setDepartments(deptRes.data.data);
      setDesignations(desigRes.data.data);
      setAllManagers(mgrRes.data.data);
    } catch {
      // handled on list fetch
    }
  }, []);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{
        data: EmployeeSummary[];
        pagination: { page: number; totalPages: number; total: number };
      }>('/employees', {
        params: {
          search,
          departmentId: deptFilter,
          designationId: desigFilter,
          status: statusFilter,
          sortBy,
          sortDir,
          page,
          limit: viewMode === 'grid' ? 9 : 10,
        },
      });
      setEmployees(data.data);
      setTotalPages(data.pagination.totalPages);
      setTotalCount(data.pagination.total);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to load employees.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, deptFilter, desigFilter, statusFilter, sortBy, sortDir, page, viewMode, showToast]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const openCreateModal = useCallback(() => {
    const firstDept = departments[0]?.id ? String(departments[0].id) : '';
    const firstDesig = designations.find((d) => String(d.department_id) === firstDept)?.id;
    setEditingId(null);
    setFormStep(1);
    setFormError('');
    setPendingAvatarFile(null);
    setPendingAvatarPreview('');
    setForm({
      ...DEFAULT_FORM,
      department_id: firstDept,
      designation_id: firstDesig ? String(firstDesig) : '',
    });
    setFormModalOpen(true);
  }, [departments, designations]);

  const handleViewEmployeeById = useCallback(async (id: number) => {
    try {
      const { data } = await api.get<{ data: EmployeeSummary }>(`/employees/${id}`);
      setViewEmployee(data.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  }, [showToast]);

  useEffect(() => {
    if (searchParams.get('new') === '1' && canManage && departments.length > 0) {
      openCreateModal();
      setSearchParams({}, { replace: true });
    }
    const viewParam = searchParams.get('view');
    if (viewParam) {
      handleViewEmployeeById(Number(viewParam));
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, canManage, departments.length, openCreateModal, handleViewEmployeeById, setSearchParams]);

  const openEditModal = async (emp: EmployeeSummary) => {
    try {
      const { data } = await api.get<{ data: EmployeeSummary }>(`/employees/${emp.id}`);
      const full = data.data;
      setEditingId(full.id);
      setFormStep(1);
      setFormError('');
      setPendingAvatarFile(null);
      setPendingAvatarPreview(full.avatar_url || '');
      setForm({
        employee_code: full.employee_code,
        full_name: full.full_name,
        email: full.email,
        phone: full.phone || '',
        address: full.address || '',
        date_of_birth: full.date_of_birth || '',
        gender: full.gender || 'Prefer not to say',
        department_id: String(full.department_id),
        designation_id: String(full.designation_id),
        joining_date: full.joining_date,
        employment_type: full.employment_type,
        base_salary: String(full.base_salary ?? 0),
        reporting_manager_id: full.reporting_manager_id ? String(full.reporting_manager_id) : '',
        status: full.status,
        createUserAccount: false,
        userRole: 'EMPLOYEE',
        initialPassword: '',
      });
      setFormModalOpen(true);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleSelectAvatarPreview = (file: File | undefined) => {
    if (!file) return;
    setPendingAvatarFile(file);
    const url = URL.createObjectURL(file);
    setPendingAvatarPreview(url);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.full_name.trim() || !form.email.trim() || !form.department_id || !form.designation_id) {
      setFormError('Full name, email, department, and designation are required.');
      return;
    }
    if (!editingId && form.createUserAccount && form.initialPassword.trim().length < 8) {
      setFormError('Initial account password must be at least 8 characters.');
      setFormStep(3);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        department_id: Number(form.department_id),
        designation_id: Number(form.designation_id),
        base_salary: Number(form.base_salary) || 0,
        reporting_manager_id: form.reporting_manager_id ? Number(form.reporting_manager_id) : null,
      };
      let savedId = editingId;
      if (editingId) {
        await api.put(`/employees/${editingId}`, payload);
        showToast('Employee profile updated.');
      } else {
        const res = await api.post<{ data: { id: number } }>('/employees', payload);
        savedId = res.data.data.id;
        showToast('Employee created successfully.');
      }

      if (savedId && pendingAvatarFile) {
        const fd = new FormData();
        fd.append('avatar', pendingAvatarFile);
        await api.post(`/employees/${savedId}/avatar`, fd);
      }

      setFormModalOpen(false);
      await loadEmployees();
      await loadMetadata();
    } catch (err) {
      setFormError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/employees/${deleteTarget.id}`);
      showToast(`Removed ${deleteTarget.full_name}.`);
      setDeleteTarget(null);
      await loadEmployees();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleAvatarUpload = async (empId: number, file: File | undefined) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('avatar', file);
    setUploadingAvatarId(empId);
    try {
      const { data } = await api.post<{ avatar_url: string }>(`/employees/${empId}/avatar`, fd);
      showToast('Profile photo uploaded.');
      setEmployees((prev) => prev.map((item) => (item.id === empId ? { ...item, avatar_url: data.avatar_url } : item)));
      if (viewEmployee?.id === empId) {
        setViewEmployee({ ...viewEmployee, avatar_url: data.avatar_url });
      }
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setUploadingAvatarId(null);
    }
  };

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
    setPage(1);
  };

  const filteredDesigsForForm = designations.filter((d) => String(d.department_id) === form.department_id);

  return (
    <div className="space-y-5">
      {/* Header & View Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Employee Directory</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            {totalCount} workforce record(s) across {departments.length} department(s)
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center p-1 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900">
            <button
              type="button"
              onClick={() => { setViewMode('grid'); setPage(1); }}
              aria-label="Grid view"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                viewMode === 'grid'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => { setViewMode('table'); setPage(1); }}
              aria-label="Table view"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                viewMode === 'table'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-4 py-2 text-sm font-medium hover:from-indigo-500 hover:to-violet-500 shadow-sm shadow-indigo-600/20 whitespace-nowrap shrink-0 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Add Employee</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters Card */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by name, employee ID, or email..."
            aria-label="Search employees"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 pl-10 pr-3 py-2 text-sm focus:bg-white dark:focus:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
          />
        </div>

        <select
          value={deptFilter}
          onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }}
          aria-label="Filter by department"
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>

        <select
          value={desigFilter}
          onChange={(e) => { setDesigFilter(e.target.value); setPage(1); }}
          aria-label="Filter by designation"
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
        >
          <option value="">All Designations</option>
          {designations.map((g) => (
            <option key={g.id} value={g.id}>{g.title}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          aria-label="Filter by status"
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PROBATION">Probation</option>
          <option value="ON_LEAVE">On Leave</option>
          <option value="TERMINATED">Terminated</option>
        </select>
      </div>

      {/* Content */}
      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : employees.length === 0 ? (
        <EmptyState
          title="No matching employees found"
          description="Try clearing one of your search filters or add a new employee record."
          action={
            canManage ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="rounded-xl bg-indigo-600 text-white px-4 py-2 text-xs font-medium hover:bg-indigo-500"
              >
                Add Employee
              </button>
            ) : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {employees.map((emp, idx) => (
              <motion.div
                key={emp.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: idx * 0.03 }}
                whileHover={{ y: -2 }}
                className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-indigo-300/70 dark:hover:border-indigo-800/70 transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    onClick={() => handleViewEmployeeById(emp.id)}
                    className="flex items-center gap-3.5 min-w-0 cursor-pointer"
                  >
                    <Avatar src={emp.avatar_url} name={emp.full_name} size="lg" />
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate hover:text-indigo-600 transition-colors">
                        {emp.full_name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {emp.designation_title}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400 mt-1">{emp.employee_code}</p>
                    </div>
                  </div>
                  <StatusIndicator status={emp.status} />
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex items-center gap-2 truncate">
                    <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{emp.department_name}</span>
                  </div>
                  <div className="flex items-center gap-2 truncate">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{emp.email}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                      <Calendar className="w-3 h-3" />
                      Joined {formatDateShort(emp.joining_date)}
                    </span>
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleViewEmployeeById(emp.id)}
                        aria-label={`View ${emp.full_name}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => openEditModal(emp)}
                          aria-label={`Edit ${emp.full_name}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canDelete && emp.id !== user?.employeeId && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(emp)}
                          aria-label={`Delete ${emp.full_name}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Pagination */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">Page {page} of {totalPages} · {totalCount} records</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-5">
                    <button type="button" onClick={() => toggleSort('full_name')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100">
                      <span>Employee</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3.5 px-4">
                    <button type="button" onClick={() => toggleSort('employee_code')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100">
                      <span>ID</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3.5 px-4">
                    <button type="button" onClick={() => toggleSort('department')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100">
                      <span>Department &amp; Role</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3.5 px-4">
                    <button type="button" onClick={() => toggleSort('joining_date')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100">
                      <span>Joined</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  {canManage && (
                    <th className="py-3.5 px-4 text-right">
                      <button type="button" onClick={() => toggleSort('base_salary')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100">
                        <span>Salary</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                  )}
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-5">
                      <div
                        onClick={() => handleViewEmployeeById(emp.id)}
                        className="flex items-center gap-3 cursor-pointer"
                      >
                        <Avatar src={emp.avatar_url} name={emp.full_name} size="sm" />
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-slate-100 truncate hover:text-indigo-600">{emp.full_name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{emp.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {emp.employee_code}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-slate-900 dark:text-slate-100 text-xs font-medium">{emp.designation_title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{emp.department_name}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      {formatDateShort(emp.joining_date)}
                    </td>
                    {canManage && (
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatCurrency(emp.base_salary)}
                      </td>
                    )}
                    <td className="py-3.5 px-4">
                      <StatusIndicator status={emp.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleViewEmployeeById(emp.id)}
                          title="View Details"
                          aria-label={`View ${emp.full_name}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => openEditModal(emp)}
                            title="Edit Employee"
                            aria-label={`Edit ${emp.full_name}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        {canDelete && emp.id !== user?.employeeId && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(emp)}
                            title="Delete Employee"
                            aria-label={`Delete ${emp.full_name}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">Page {page} of {totalPages} · {totalCount} records</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Section Create / Edit Modal */}
      <Modal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingId ? 'Edit Employee Profile' : 'Onboard New Employee'}
        subtitle={editingId ? 'Update personal identity, organizational placement, and compensation.' : 'Complete the three sections below to onboard a team member.'}
      >
        <form onSubmit={handleFormSubmit} className="space-y-5">
          {/* Section Tabs */}
          <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
            {[
              { step: 1, label: '01. Personal Info' },
              { step: 2, label: '02. Role & Pay' },
              { step: 3, label: '03. Portal Access' },
            ].map((s) => (
              <button
                key={s.step}
                type="button"
                onClick={() => setFormStep(s.step as 1 | 2 | 3)}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-all ${
                  formStep === s.step
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {formError && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/40 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          {formStep === 1 && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950">
                <Avatar src={pendingAvatarPreview} name={form.full_name || 'New Employee'} size="lg" />
                <div className="flex-1">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Profile Portrait</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">JPG, PNG, or WEBP up to 2MB</p>
                </div>
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choose Image</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleSelectAvatarPreview(e.target.files?.[0])}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Work Email *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Phone Number</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Date of Birth</label>
                  <input
                    type="date"
                    value={form.date_of_birth}
                    onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Gender</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Non-binary">Non-binary</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
                {!editingId && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Employee ID (optional)</label>
                    <input
                      type="text"
                      value={form.employee_code}
                      onChange={(e) => setForm({ ...form, employee_code: e.target.value })}
                      placeholder="Auto-generated"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono"
                    />
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Residential Address</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                />
              </div>
            </div>
          )}

          {formStep === 2 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Department *</label>
                <select
                  required
                  value={form.department_id}
                  onChange={(e) => {
                    const nextDept = e.target.value;
                    const firstMatch = designations.find((d) => String(d.department_id) === nextDept);
                    setForm({ ...form, department_id: nextDept, designation_id: firstMatch ? String(firstMatch.id) : '' });
                  }}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                >
                  <option value="">Select department...</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Designation *</label>
                <select
                  required
                  value={form.designation_id}
                  onChange={(e) => setForm({ ...form, designation_id: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                >
                  <option value="">Select designation...</option>
                  {filteredDesigsForForm.map((g) => (
                    <option key={g.id} value={g.id}>{g.title} ({g.level})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Joining Date *</label>
                <input
                  type="date"
                  required
                  value={form.joining_date}
                  onChange={(e) => setForm({ ...form, joining_date: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Employment Type</label>
                <select
                  value={form.employment_type}
                  onChange={(e) => setForm({ ...form, employment_type: e.target.value as EmploymentType })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                >
                  <option value="FULL_TIME">Full Time</option>
                  <option value="PART_TIME">Part Time</option>
                  <option value="CONTRACT">Contract</option>
                  <option value="INTERN">Intern</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Annual Base Salary (USD)</label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={form.base_salary}
                  onChange={(e) => setForm({ ...form, base_salary: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Reporting Manager</label>
                <select
                  value={form.reporting_manager_id}
                  onChange={(e) => setForm({ ...form, reporting_manager_id: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                >
                  <option value="">None (Executive Direct)</option>
                  {allManagers
                    .filter((m) => m.id !== editingId)
                    .map((m) => (
                      <option key={m.id} value={m.id}>{m.full_name} ({m.employee_code})</option>
                    ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Employment Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as EmployeeStatus })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="PROBATION">Probation</option>
                  <option value="ON_LEAVE">On Leave</option>
                  <option value="TERMINATED">Terminated</option>
                </select>
              </div>
            </div>
          )}

          {formStep === 3 && (
            <div className="space-y-4">
              {editingId ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-xs text-slate-600 dark:text-slate-400">
                  User login roles and password resets for existing employees are managed in <strong>Administration &rarr; User Accounts</strong>.
                </div>
              ) : (
                <>
                  <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                    <input
                      type="checkbox"
                      checked={form.createUserAccount}
                      onChange={(e) => setForm({ ...form, createUserAccount: e.target.checked })}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <span>Provision system login account for this employee</span>
                  </label>

                  {form.createUserAccount && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {user?.role === 'ADMIN' && (
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Account Role</label>
                          <select
                            value={form.userRole}
                            onChange={(e) => setForm({ ...form, userRole: e.target.value as 'EMPLOYEE' | 'HR' | 'ADMIN' })}
                            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                          >
                            <option value="EMPLOYEE">Employee</option>
                            <option value="HR">HR</option>
                            <option value="ADMIN">Admin</option>
                          </select>
                        </div>
                      )}
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Initial Password (min 8 chars) *</label>
                        <input
                          type="password"
                          minLength={8}
                          required={form.createUserAccount}
                          value={form.initialPassword}
                          onChange={(e) => setForm({ ...form, initialPassword: e.target.value })}
                          placeholder="Choose initial password"
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Footer Controls */}
          <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {formStep > 1 && (
                <button
                  type="button"
                  onClick={() => setFormStep((s) => (s - 1) as 1 | 2 | 3)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Previous
                </button>
              )}
              {formStep < 3 && (
                <button
                  type="button"
                  onClick={() => setFormStep((s) => (s + 1) as 1 | 2 | 3)}
                  className="px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                >
                  Next Section
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-medium hover:from-indigo-500 hover:to-violet-500 shadow-sm shadow-indigo-600/20 disabled:opacity-50"
              >
                {submitting ? 'Saving...' : editingId ? 'Save Changes' : 'Create Employee'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Rich Employee Detail Modal */}
      <Modal
        open={Boolean(viewEmployee)}
        onClose={() => setViewEmployee(null)}
        title="Employee Profile"
        subtitle={viewEmployee?.employee_code}
      >
        {viewEmployee && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-gradient-to-br from-slate-50 to-indigo-50/40 dark:from-slate-950 dark:to-indigo-950/20 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Avatar src={viewEmployee.avatar_url} name={viewEmployee.full_name} size="xl" />
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{viewEmployee.full_name}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {viewEmployee.designation_title} · {viewEmployee.department_name}
                  </p>
                  <div className="mt-2 flex items-center gap-2.5">
                    <StatusIndicator status={viewEmployee.status} />
                    <span className="text-xs font-mono text-slate-500">{viewEmployee.employment_type.replace('_', ' ')}</span>
                  </div>
                </div>
              </div>
              {canManage && (
                <div className="flex items-center gap-2 shrink-0">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingAvatarId === viewEmployee.id ? 'Uploading...' : 'Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handleAvatarUpload(viewEmployee.id, e.target.files?.[0])}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewEmployee;
                      setViewEmployee(null);
                      openEditModal(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-500"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                </div>
              )}
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 p-3.5">
                <dt className="text-xs text-slate-500 dark:text-slate-400">Work Email</dt>
                <dd className="font-medium mt-1 truncate">{viewEmployee.email}</dd>
              </div>
              <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 p-3.5">
                <dt className="text-xs text-slate-500 dark:text-slate-400">Phone</dt>
                <dd className="font-medium mt-1">{viewEmployee.phone || 'Restricted / Not set'}</dd>
              </div>
              <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 p-3.5">
                <dt className="text-xs text-slate-500 dark:text-slate-400">Joining Date</dt>
                <dd className="font-medium mt-1 tabular-nums">{formatDateShort(viewEmployee.joining_date)}</dd>
              </div>
              <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 p-3.5">
                <dt className="text-xs text-slate-500 dark:text-slate-400">Reporting Manager</dt>
                <dd className="font-medium mt-1 inline-flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-indigo-500" />
                  <span>{viewEmployee.manager_name || 'Executive Direct'}</span>
                </dd>
              </div>
              {(canManage || viewEmployee.id === user?.employeeId) && (
                <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 p-3.5">
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Annual Base Salary</dt>
                  <dd className="font-mono font-bold text-indigo-600 dark:text-indigo-400 mt-1 tabular-nums">
                    {formatCurrency(viewEmployee.base_salary)}
                  </dd>
                </div>
              )}
              <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 p-3.5">
                <dt className="text-xs text-slate-500 dark:text-slate-400">Address</dt>
                <dd className="font-medium mt-1">{viewEmployee.address || 'Restricted / Not set'}</dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirm Employee Deletion"
        maxWidthClass="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Are you sure you want to permanently delete <strong>{deleteTarget.full_name}</strong> ({deleteTarget.employee_code})? This will remove their linked attendance, leave, and payroll history.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-medium hover:bg-rose-500"
              >
                Delete Employee
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
