export type UserRole = 'ADMIN' | 'HR' | 'EMPLOYEE';
export type EmployeeStatus = 'ACTIVE' | 'ON_LEAVE' | 'PROBATION' | 'TERMINATED';
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN';
export type AttendanceStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'HALF_DAY' | 'ON_LEAVE';
export type LeaveCategory = 'CASUAL' | 'SICK' | 'EARNED' | 'UNPAID';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type PayrollStatus = 'DRAFT' | 'PROCESSED' | 'PAID';

export interface EmployeeSummary {
  id: number;
  employee_code: string;
  full_name: string;
  email: string;
  phone?: string;
  address?: string;
  date_of_birth?: string;
  gender: string;
  department_id: number;
  designation_id: number;
  joining_date: string;
  employment_type: EmploymentType;
  base_salary?: number;
  reporting_manager_id: number | null;
  status: EmployeeStatus;
  avatar_url: string;
  department_name?: string;
  designation_title?: string;
  manager_name?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AuthUser {
  id: number;
  email: string;
  role: UserRole;
  isActive: boolean;
  employeeId: number | null;
  employee: EmployeeSummary | null;
}

export interface Department {
  id: number;
  code: string;
  name: string;
  description: string;
  manager_employee_id: number | null;
  manager_name?: string | null;
  manager_avatar?: string | null;
  budget: number;
  employee_count?: number;
  active_count?: number;
}

export interface Designation {
  id: number;
  title: string;
  department_id: number;
  department_name?: string;
  level: string;
  min_salary: number;
  max_salary: number;
  employee_count?: number;
}

export interface AttendanceRecord {
  id: number;
  employee_id: number;
  employee_code?: string;
  full_name?: string;
  avatar_url?: string;
  department_name?: string;
  work_date: string;
  check_in: string | null;
  check_out: string | null;
  working_hours: number;
  status: AttendanceStatus;
  notes: string;
}

export interface LeaveRequest {
  id: number;
  employee_id: number;
  employee_code?: string;
  full_name?: string;
  avatar_url?: string;
  department_name?: string;
  category: LeaveCategory;
  start_date: string;
  end_date: string;
  total_days: number;
  reason: string;
  status: LeaveStatus;
  reviewed_by_email?: string | null;
  review_notes: string;
  reviewed_at: string | null;
  created_at: string;
}

export interface LeaveBalance {
  id: number;
  employee_id: number;
  employee_code?: string;
  full_name?: string;
  department_name?: string;
  year: number;
  casual_total: number;
  casual_used: number;
  sick_total: number;
  sick_used: number;
  earned_total: number;
  earned_used: number;
  unpaid_used: number;
}

export interface PayrollRecord {
  id: number;
  employee_id: number;
  employee_code?: string;
  full_name?: string;
  email?: string;
  phone?: string;
  joining_date?: string;
  employment_type?: EmploymentType;
  department_name?: string;
  department_code?: string;
  designation_title?: string;
  pay_month: number;
  pay_year: number;
  basic_salary: number;
  allowances: number;
  bonus: number;
  deductions: number;
  tax_deduction: number;
  net_salary: number;
  status: PayrollStatus;
  paid_at: string | null;
  notes: string;
}

export interface SystemUserAccount {
  id: number;
  email: string;
  role: UserRole;
  is_active: number;
  employee_id: number | null;
  last_login_at: string | null;
  created_at: string;
  employee_code?: string | null;
  full_name?: string | null;
  avatar_url?: string | null;
  department_name?: string | null;
}

export interface AuditLog {
  id: number;
  actor_user_id: number | null;
  actor_email: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
  ip_address: string;
  created_at: string;
}
