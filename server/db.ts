import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const DB_FILENAME = process.env.VITEST === 'true' ? 'ems.test.db' : 'ems.db';
const DB_PATH = path.resolve(DATA_DIR, DB_FILENAME);
export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      manager_employee_id INTEGER NULL,
      budget REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS designations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      department_id INTEGER NOT NULL,
      level TEXT NOT NULL DEFAULT 'Mid-Level',
      min_salary REAL NOT NULL DEFAULT 0,
      max_salary REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(title, department_id),
      FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      date_of_birth TEXT NOT NULL DEFAULT '',
      gender TEXT NOT NULL DEFAULT 'Prefer not to say',
      department_id INTEGER NOT NULL,
      designation_id INTEGER NOT NULL,
      joining_date TEXT NOT NULL,
      employment_type TEXT NOT NULL DEFAULT 'FULL_TIME' CHECK (employment_type IN ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN')),
      base_salary REAL NOT NULL DEFAULT 0,
      reporting_manager_id INTEGER NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ON_LEAVE', 'PROBATION', 'TERMINATED')),
      avatar_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT,
      FOREIGN KEY (designation_id) REFERENCES designations(id) ON DELETE RESTRICT,
      FOREIGN KEY (reporting_manager_id) REFERENCES employees(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('ADMIN', 'HR', 'EMPLOYEE')),
      is_active INTEGER NOT NULL DEFAULT 1,
      employee_id INTEGER NULL UNIQUE,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      last_login_at TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      work_date TEXT NOT NULL,
      check_in TEXT NULL,
      check_out TEXT NULL,
      working_hours REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'PRESENT' CHECK (status IN ('PRESENT', 'LATE', 'ABSENT', 'HALF_DAY', 'ON_LEAVE')),
      notes TEXT NOT NULL DEFAULT '',
      marked_by_user_id INTEGER NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(employee_id, work_date),
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
      FOREIGN KEY (marked_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS leaves (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('CASUAL', 'SICK', 'EARNED', 'UNPAID')),
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      total_days INTEGER NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
      reviewed_by_user_id INTEGER NULL,
      review_notes TEXT NOT NULL DEFAULT '',
      reviewed_at TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
      FOREIGN KEY (reviewed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS leave_balances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      year INTEGER NOT NULL,
      casual_total INTEGER NOT NULL DEFAULT 12,
      casual_used INTEGER NOT NULL DEFAULT 0,
      sick_total INTEGER NOT NULL DEFAULT 10,
      sick_used INTEGER NOT NULL DEFAULT 0,
      earned_total INTEGER NOT NULL DEFAULT 18,
      earned_used INTEGER NOT NULL DEFAULT 0,
      unpaid_used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(employee_id, year),
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payroll (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      pay_month INTEGER NOT NULL CHECK (pay_month BETWEEN 1 AND 12),
      pay_year INTEGER NOT NULL,
      basic_salary REAL NOT NULL DEFAULT 0,
      allowances REAL NOT NULL DEFAULT 0,
      bonus REAL NOT NULL DEFAULT 0,
      deductions REAL NOT NULL DEFAULT 0,
      tax_deduction REAL NOT NULL DEFAULT 0,
      net_salary REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PROCESSED', 'PAID')),
      paid_at TEXT NULL,
      notes TEXT NOT NULL DEFAULT '',
      generated_by_user_id INTEGER NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(employee_id, pay_month, pay_year),
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
      FOREIGN KEY (generated_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER NULL,
      actor_email TEXT NOT NULL DEFAULT 'system',
      actor_role TEXT NOT NULL DEFAULT 'SYSTEM',
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL,
      ip_address TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_employees_dept ON employees(department_id);
    CREATE INDEX IF NOT EXISTS idx_employees_status ON employees(status);
    CREATE INDEX IF NOT EXISTS idx_employees_code ON employees(employee_code);
    CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(work_date);
    CREATE INDEX IF NOT EXISTS idx_attendance_emp_date ON attendance(employee_id, work_date);
    CREATE INDEX IF NOT EXISTS idx_leaves_emp_status ON leaves(employee_id, status);
    CREATE INDEX IF NOT EXISTS idx_payroll_period ON payroll(pay_year, pay_month);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
  `);

  seedDomainData();
  syncEnvAdminPassword();
}

function syncEnvAdminPassword(): void {
  const envAdminPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();
  if (!envAdminPass) {
    return;
  }

  const hash = bcrypt.hashSync(envAdminPass, 10);
  const existingAdmin = db.prepare(`SELECT id FROM users WHERE role = 'ADMIN' ORDER BY id ASC LIMIT 1`).get() as { id: number } | undefined;
  const adminEmp = db.prepare(`SELECT id FROM employees WHERE email = 'admin@meridianhr.io' LIMIT 1`).get() as { id: number } | undefined;

  if (existingAdmin) {
    db.prepare(`UPDATE users SET password_hash = ?, is_active = 1, updated_at = datetime('now') WHERE id = ?`).run(hash, existingAdmin.id);
  } else {
    db.prepare(`
      INSERT INTO users (email, password_hash, role, is_active, employee_id)
      VALUES ('admin@meridianhr.io', ?, 'ADMIN', 1, ?)
    `).run(hash, adminEmp?.id ?? null);
  }
}

function seedDomainData(): void {
  const deptCount = (db.prepare(`SELECT COUNT(*) as c FROM departments`).get() as { c: number }).c;
  if (deptCount > 0) {
    return;
  }

  const seedTx = db.transaction(() => {
    const insertDept = db.prepare(`
      INSERT INTO departments (code, name, description, budget) VALUES (?, ?, ?, ?)
    `);

    const dEng = Number(insertDept.run('ENG', 'Engineering', 'Core platform, cloud infrastructure, and product engineering teams.', 2400000).lastInsertRowid);
    const dHr = Number(insertDept.run('HR', 'People Operations', 'Talent acquisition, employee relations, compliance, and total rewards.', 680000).lastInsertRowid);
    const dProd = Number(insertDept.run('PRD', 'Product & Design', 'Product strategy, UX architecture, and design systems.', 1150000).lastInsertRowid);
    const dFin = Number(insertDept.run('FIN', 'Finance & Payroll', 'Corporate accounting, payroll operations, and FP&A.', 890000).lastInsertRowid);
    const dOps = Number(insertDept.run('OPS', 'Customer Operations', 'Enterprise onboarding, technical support, and account reliability.', 940000).lastInsertRowid);

    const insertDesig = db.prepare(`
      INSERT INTO designations (title, department_id, level, min_salary, max_salary) VALUES (?, ?, ?, ?, ?)
    `);

    const desVpEng = Number(insertDesig.run('VP of Engineering', dEng, 'Executive', 180000, 240000).lastInsertRowid);
    const desPrincipal = Number(insertDesig.run('Principal Software Engineer', dEng, 'Staff', 155000, 205000).lastInsertRowid);
    const desSrSwe = Number(insertDesig.run('Senior Software Engineer', dEng, 'Senior', 125000, 165000).lastInsertRowid);
    const desSwe = Number(insertDesig.run('Software Engineer', dEng, 'Mid-Level', 95000, 128000).lastInsertRowid);
    const desHrDir = Number(insertDesig.run('Director of People Operations', dHr, 'Director', 135000, 175000).lastInsertRowid);
    const desHrSpec = Number(insertDesig.run('HR Generalist', dHr, 'Mid-Level', 78000, 102000).lastInsertRowid);
    const desProdMgr = Number(insertDesig.run('Senior Product Manager', dProd, 'Senior', 130000, 168000).lastInsertRowid);
    const desDesigner = Number(insertDesig.run('Staff Product Designer', dProd, 'Staff', 125000, 162000).lastInsertRowid);
    const desFinLead = Number(insertDesig.run('Payroll & Finance Lead', dFin, 'Senior', 110000, 145000).lastInsertRowid);
    const desOpsLead = Number(insertDesig.run('Operations Manager', dOps, 'Manager', 105000, 138000).lastInsertRowid);

    const insertEmp = db.prepare(`
      INSERT INTO employees (
        employee_code, full_name, email, phone, address, date_of_birth, gender,
        department_id, designation_id, joining_date, employment_type, base_salary,
        reporting_manager_id, status, avatar_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const eAdmin = Number(insertEmp.run(
      'EMP-2024-0001', 'Priya Nair', 'admin@meridianhr.io', '+1 (415) 555-0142',
      '450 Mission St, Suite 1200, San Francisco, CA', '1987-04-12', 'Female',
      dEng, desVpEng, '2024-01-15', 'FULL_TIME', 210000, null, 'ACTIVE',
      '/src/assets/images/avatar_admin_exec_1796979548271.jpg'
    ).lastInsertRowid);

    const eHr = Number(insertEmp.run(
      'EMP-2024-0002', 'Marcus Vance', 'hr@meridianhr.io', '+1 (415) 555-0188',
      '712 Howard St, San Francisco, CA', '1985-09-21', 'Male',
      dHr, desHrDir, '2024-02-01', 'FULL_TIME', 152000, eAdmin, 'ACTIVE',
      '/src/assets/images/avatar_hr_director_1796979547857.jpg'
    ).lastInsertRowid);

    const ePrincipal = Number(insertEmp.run(
      'EMP-2024-0003', 'Mei-Ling Chen', 'employee@meridianhr.io', '+1 (415) 555-0194',
      '228 Brannan St, Apt 4B, San Francisco, CA', '1991-06-08', 'Female',
      dEng, desPrincipal, '2024-03-10', 'FULL_TIME', 178000, eAdmin, 'ACTIVE',
      '/src/assets/images/avatar_eng_lead_1796979547470.jpg'
    ).lastInsertRowid);

    const eProd = Number(insertEmp.run(
      'EMP-2024-0004', 'Henrik Lindqvist', 'henrik.lindqvist@meridianhr.io', '+1 (415) 555-0117',
      '880 Harrison St, San Francisco, CA', '1990-11-19', 'Male',
      dProd, desProdMgr, '2024-04-08', 'FULL_TIME', 148000, eAdmin, 'ACTIVE',
      '/src/assets/images/avatar_product_mgr_1796979547863.jpg'
    ).lastInsertRowid);

    const eFin = Number(insertEmp.run(
      'EMP-2024-0005', 'Camila Reyes', 'camila.reyes@meridianhr.io', '+1 (415) 555-0163',
      '195 Folsom St, San Francisco, CA', '1992-02-27', 'Female',
      dFin, desFinLead, '2024-05-20', 'FULL_TIME', 132000, eAdmin, 'ACTIVE',
      '/src/assets/images/avatar_finance_analyst_1796979549838.jpg'
    ).lastInsertRowid);

    const e6 = Number(insertEmp.run(
      'EMP-2025-0006', 'Devon Brooks', 'devon.brooks@meridianhr.io', '+1 (415) 555-0205',
      '310 Townsend St, San Francisco, CA', '1994-08-14', 'Male',
      dEng, desSrSwe, '2025-02-10', 'FULL_TIME', 142000, ePrincipal, 'ACTIVE', ''
    ).lastInsertRowid);

    const e7 = Number(insertEmp.run(
      'EMP-2025-0007', 'Hannah Alverez', 'hannah.alverez@meridianhr.io', '+1 (415) 555-0219',
      '640 Octavia St, San Francisco, CA', '1995-03-04', 'Female',
      dProd, desDesigner, '2025-05-12', 'FULL_TIME', 138000, eProd, 'ON_LEAVE', ''
    ).lastInsertRowid);

    const e8 = Number(insertEmp.run(
      'EMP-2025-0008', 'Tariq Al-Mansoor', 'tariq.mansoor@meridianhr.io', '+1 (415) 555-0231',
      '1420 Polk St, San Francisco, CA', '1993-12-01', 'Male',
      dOps, desOpsLead, '2025-08-18', 'FULL_TIME', 118000, eAdmin, 'ACTIVE', ''
    ).lastInsertRowid);

    const e9 = Number(insertEmp.run(
      'EMP-2026-0009', 'Clara Okafor', 'clara.okafor@meridianhr.io', '+1 (415) 555-0244',
      '920 Valencia St, San Francisco, CA', '1996-07-23', 'Female',
      dHr, desHrSpec, '2026-03-09', 'FULL_TIME', 92000, eHr, 'ACTIVE', ''
    ).lastInsertRowid);

    const e10 = Number(insertEmp.run(
      'EMP-2026-0010', 'Lucas Moretti', 'lucas.moretti@meridianhr.io', '+1 (415) 555-0259',
      '505 Divisadero St, San Francisco, CA', '1998-01-16', 'Male',
      dEng, desSwe, '2026-07-06', 'FULL_TIME', 112000, ePrincipal, 'ACTIVE', ''
    ).lastInsertRowid);

    const e11 = Number(insertEmp.run(
      'EMP-2026-0011', 'Nadia Petrov', 'nadia.petrov@meridianhr.io', '+1 (415) 555-0271',
      '1125 Market St, San Francisco, CA', '1997-05-29', 'Female',
      dEng, desSwe, '2026-09-14', 'FULL_TIME', 108000, ePrincipal, 'PROBATION', ''
    ).lastInsertRowid);

    const e12 = Number(insertEmp.run(
      'EMP-2026-0012', 'Julian Park', 'julian.park@meridianhr.io', '+1 (415) 555-0288',
      '780 Bryant St, San Francisco, CA', '1995-10-11', 'Male',
      dOps, desOpsLead, '2026-11-02', 'CONTRACT', 98000, e8, 'ACTIVE', ''
    ).lastInsertRowid);

    // Assign department managers
    db.prepare(`UPDATE departments SET manager_employee_id = ? WHERE id = ?`).run(eAdmin, dEng);
    db.prepare(`UPDATE departments SET manager_employee_id = ? WHERE id = ?`).run(eHr, dHr);
    db.prepare(`UPDATE departments SET manager_employee_id = ? WHERE id = ?`).run(eProd, dProd);
    db.prepare(`UPDATE departments SET manager_employee_id = ? WHERE id = ?`).run(eFin, dFin);
    db.prepare(`UPDATE departments SET manager_employee_id = ? WHERE id = ?`).run(e8, dOps);

    const allEmpIds = [eAdmin, eHr, ePrincipal, eProd, eFin, e6, e7, e8, e9, e10, e11, e12];
    const currentYear = new Date().getFullYear();

    // Seed leave balances for current year
    const insertBalance = db.prepare(`
      INSERT INTO leave_balances (employee_id, year, casual_total, casual_used, sick_total, sick_used, earned_total, earned_used, unpaid_used)
      VALUES (?, ?, 12, ?, 10, ?, 18, ?, 0)
    `);
    for (const empId of allEmpIds) {
      const casualUsed = empId === ePrincipal ? 2 : empId === e7 ? 3 : empId === e6 ? 1 : 0;
      const sickUsed = empId === e10 ? 2 : empId === eFin ? 1 : 0;
      const earnedUsed = empId === e7 ? 4 : empId === eProd ? 3 : 0;
      insertBalance.run(empId, currentYear, casualUsed, sickUsed, earnedUsed);
    }

    // Seed attendance for past 14 days + today (except today for ePrincipal so they can test live Check-In!)
    const insertAttendance = db.prepare(`
      INSERT INTO attendance (employee_id, work_date, check_in, check_out, working_hours, status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const today = new Date();
    for (let offset = 13; offset >= 0; offset--) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const dayOfWeek = d.getDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) continue;
      const dateStr = d.toISOString().slice(0, 10);

      for (const empId of allEmpIds) {
        if (offset === 0 && empId === ePrincipal) {
          // Leave today's check-in open for the sample Employee account so Check-In works immediately
          continue;
        }
        if (empId === e7 && offset <= 2) {
          insertAttendance.run(empId, dateStr, null, null, 0, 'ON_LEAVE', 'Approved annual leave');
          continue;
        }
        if (empId === e12 && offset === 0) {
          insertAttendance.run(empId, dateStr, null, null, 0, 'ABSENT', 'Unscheduled absence');
          continue;
        }
        const isLate = (empId + offset) % 7 === 0;
        const checkIn = isLate ? '09:42' : '08:55';
        const checkOut = offset === 0 ? null : (isLate ? '18:15' : '17:35');
        const hours = offset === 0 ? 0 : (isLate ? 8.55 : 8.67);
        insertAttendance.run(empId, dateStr, checkIn, checkOut, hours, isLate ? 'LATE' : 'PRESENT', isLate ? 'Arrived after 09:30 threshold' : '');
      }
    }

    // Seed leave requests
    const insertLeave = db.prepare(`
      INSERT INTO leaves (employee_id, category, start_date, end_date, total_days, reason, status, review_notes, reviewed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const addDaysStr = (base: Date, delta: number) => {
      const dt = new Date(base);
      dt.setDate(base.getDate() + delta);
      return dt.toISOString().slice(0, 10);
    };

    insertLeave.run(e7, 'EARNED', addDaysStr(today, -2), addDaysStr(today, 1), 4, 'Family winter travel in Oregon.', 'APPROVED', 'Approved by People Ops. Handover completed.', addDaysStr(today, -6));
    insertLeave.run(ePrincipal, 'CASUAL', addDaysStr(today, 5), addDaysStr(today, 6), 2, 'Personal relocation logistics and utility setup.', 'PENDING', '', null);
    insertLeave.run(e6, 'SICK', addDaysStr(today, 2), addDaysStr(today, 2), 1, 'Dental procedure and recovery.', 'PENDING', '', null);
    insertLeave.run(e10, 'CASUAL', addDaysStr(today, 8), addDaysStr(today, 10), 3, 'Attending sister wedding out of state.', 'PENDING', '', null);
    insertLeave.run(eProd, 'EARNED', addDaysStr(today, -22), addDaysStr(today, -20), 3, 'Long weekend retreat.', 'APPROVED', 'Approved.', addDaysStr(today, -26));

    // Seed 3 months of payroll records
    const insertPayroll = db.prepare(`
      INSERT INTO payroll (employee_id, pay_month, pay_year, basic_salary, allowances, bonus, deductions, tax_deduction, net_salary, status, paid_at, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (let mOffset = 2; mOffset >= 0; mOffset--) {
      const pDate = new Date(today.getFullYear(), today.getMonth() - mOffset, 1);
      const pMonth = pDate.getMonth() + 1;
      const pYear = pDate.getFullYear();
      const status = mOffset === 0 ? 'PROCESSED' : 'PAID';
      const paidAt = mOffset === 0 ? null : `${pYear}-${String(pMonth).padStart(2, '0')}-28`;

      for (const empId of allEmpIds) {
        const empRow = db.prepare(`SELECT base_salary FROM employees WHERE id = ?`).get(empId) as { base_salary: number };
        const basic = Math.round((empRow.base_salary / 12) * 100) / 100;
        const allowances = Math.round(basic * 0.12 * 100) / 100;
        const bonus = mOffset === 1 && empId <= 5 ? 1200 : 0;
        const deductions = 220;
        const tax = Math.round((basic + allowances + bonus) * 0.21 * 100) / 100;
        const net = Math.round((basic + allowances + bonus - deductions - tax) * 100) / 100;
        insertPayroll.run(
          empId, pMonth, pYear, basic, allowances, bonus, deductions, tax, net,
          status, paidAt, mOffset === 0 ? 'Scheduled for end-of-month disbursement' : 'Direct deposit settled'
        );
      }
    }

    // Seed initial audit logs
    const insertAudit = db.prepare(`
      INSERT INTO audit_logs (actor_email, actor_role, action, entity_type, entity_id, summary, ip_address)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertAudit.run('system@meridianhr.io', 'SYSTEM', 'SEED_DATABASE', 'SYSTEM', 'init', 'Initialized Meridian HR organizational structure, 5 departments, 12 employees, and payroll cycles.', '127.0.0.1');
    insertAudit.run('hr@meridianhr.io', 'HR', 'APPROVE_LEAVE', 'LEAVE', '1', 'Approved 4-day Earned Leave request for Hannah Alverez.', '10.0.4.18');
    insertAudit.run('admin@meridianhr.io', 'ADMIN', 'GENERATE_PAYROLL', 'PAYROLL', `${today.getFullYear()}-${today.getMonth() + 1}`, 'Generated monthly payroll batch for 12 active employees.', '10.0.4.12');
  });

  seedTx();
}
