import { useState } from 'react';
import { motion } from 'motion/react';
import {
  LayoutDashboard,
  Users,
  Building2,
  Clock,
  CalendarDays,
  Wallet,
  BarChart3,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react';

const avatarAdmin = '/src/assets/images/avatar_admin_exec_1796979548271.jpg';
const avatarHr = '/src/assets/images/avatar_hr_director_1796979547857.jpg';
const avatarEng = '/src/assets/images/avatar_eng_lead_1796979547470.jpg';
const avatarPm = '/src/assets/images/avatar_product_mgr_1796979547863.jpg';
const avatarFin = '/src/assets/images/avatar_finance_analyst_1796979549838.jpg';

const DIRECTORY_PREVIEW = [
  { name: 'Elena Vance', role: 'HR Director', dept: 'People & Culture', status: 'Active', avatar: avatarHr },
  { name: 'Marcus Thorne', role: 'Principal Architect', dept: 'Engineering', status: 'Active', avatar: avatarEng },
  { name: 'Sophia Chen', role: 'Product Lead', dept: 'Product Design', status: 'Active', avatar: avatarPm },
  { name: 'Priya Nair', role: 'Finance Lead', dept: 'Finance & Legal', status: 'Active', avatar: avatarFin },
];

const DEPT_BARS = [
  { name: 'Engineering', count: 42, pct: '84%', color: 'bg-indigo-600' },
  { name: 'Product Design', count: 24, pct: '58%', color: 'bg-violet-600' },
  { name: 'People & Ops', count: 18, pct: '44%', color: 'bg-emerald-500' },
  { name: 'Finance', count: 14, pct: '35%', color: 'bg-amber-500' },
];

export function ProductShowcaseSection() {
  const [activeView, setActiveView] = useState<'overview' | 'directory' | 'payroll'>('overview');

  return (
    <section id="showcase" className="py-20 sm:py-28 bg-[#F8FAFC] dark:bg-slate-950/60 border-y border-slate-200/70 dark:border-slate-800/80 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.35 }}
          className="text-center max-w-2xl mx-auto space-y-3 mb-12"
        >
          <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
            Interactive Workspace Preview
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
            Your Entire HR Workspace. One Platform.
          </h2>
          <p className="text-base text-slate-600 dark:text-slate-400">
            Switch between executive analytics, the employee directory, and monthly payroll cycles to inspect how PeopleFlow brings every HR workflow together.
          </p>

          {/* Interactive View Switcher */}
          <div className="pt-3 flex justify-center">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800">
              {(
                [
                  ['overview', 'Dashboard Overview'],
                  ['directory', 'Employee Directory'],
                  ['payroll', 'Payroll & Slips'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveView(key)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                    activeView === key
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Desktop App Mockup with Perspective & Floating Stat Callouts */}
        <div className="relative max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45 }}
            className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl shadow-slate-950/10 overflow-hidden lg:[transform:perspective(1600px)_rotateX(1.5deg)]"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[460px]">
              {/* Dark Navy Sidebar matching AppLayout */}
              <div className="hidden lg:flex lg:col-span-3 flex-col justify-between bg-[#111827] text-slate-300 p-4 border-r border-slate-800">
                <div className="space-y-6">
                  <div className="flex items-center gap-2.5 px-2 pt-1">
                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white">
                      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-current" strokeWidth="2.2">
                        <path d="M4 18V6l8 6 8-6v12" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                    <span className="text-sm font-bold text-white">PeopleFlow</span>
                  </div>

                  <div className="space-y-1">
                    <p className="px-2 pb-1 text-[10px] font-semibold tracking-wider text-slate-500">Workspace</p>
                    {[
                      { key: 'overview', label: 'Dashboard', Icon: LayoutDashboard },
                      { key: 'directory', label: 'Employees', Icon: Users },
                      { key: 'payroll', label: 'Payroll', Icon: Wallet },
                    ].map((nav) => {
                      const Icon = nav.Icon;
                      const active = activeView === nav.key;
                      return (
                        <button
                          key={nav.key}
                          type="button"
                          onClick={() => setActiveView(nav.key as typeof activeView)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                            active
                              ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                              : 'text-slate-300/80 hover:text-white hover:bg-white/[0.06]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{nav.label}</span>
                        </button>
                      );
                    })}
                    {[
                      { label: 'Departments', Icon: Building2 },
                      { label: 'Attendance', Icon: Clock },
                      { label: 'Leave Requests', Icon: CalendarDays },
                      { label: 'Reports', Icon: BarChart3 },
                    ].map((item) => {
                      const Icon = item.Icon;
                      return (
                        <div
                          key={item.label}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-400"
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{item.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 px-2 pt-3 border-t border-white/10">
                  <img src={avatarAdmin} alt="Admin user" referrerPolicy="no-referrer" className="w-7 h-7 rounded-full object-cover" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">Alex Morgan</p>
                    <p className="text-[10px] text-slate-400">Administrator</p>
                  </div>
                </div>
              </div>

              {/* Right Main Preview Canvas */}
              <div className="lg:col-span-9 p-5 sm:p-6 bg-[#F8FAFC] dark:bg-slate-950/70 space-y-5">
                {/* Preview Top Header */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-slate-800">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {activeView === 'overview'
                        ? 'Executive Workforce Dashboard'
                        : activeView === 'directory'
                        ? 'Employee Directory'
                        : 'Payroll & Compensation Cycles'}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Unified role-based view for organization operations
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>Live Analytics</span>
                  </div>
                </div>

                {activeView === 'overview' && (
                  <div className="space-y-5">
                    {/* 4 KPI Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: 'Headcount', val: '148', note: '5 departments' },
                        { label: 'Present Today', val: '140', note: '94.6% on-time' },
                        { label: 'On Leave', val: '5', note: 'Approved time off' },
                        { label: 'Pending Approvals', val: '4', note: 'Leave requests' },
                      ].map((k) => (
                        <div key={k.label} className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{k.label}</p>
                          <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{k.val}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">{k.note}</p>
                        </div>
                      ))}
                    </div>

                    {/* Attendance Bars + Department Analytics */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      <div className="md:col-span-7 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                        <div className="flex items-center justify-between mb-4">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">Weekly Attendance Breakdown</p>
                          <span className="text-[11px] text-slate-400">Mon – Fri</span>
                        </div>
                        <div className="grid grid-cols-5 gap-3 items-end h-36 pt-2">
                          {[
                            { day: 'Mon', h: '88%' },
                            { day: 'Tue', h: '94%' },
                            { day: 'Wed', h: '91%' },
                            { day: 'Thu', h: '96%' },
                            { day: 'Fri', h: '89%' },
                          ].map((bar) => (
                            <div key={bar.day} className="flex flex-col items-center gap-2 h-full justify-end">
                              <div className="w-full max-w-[34px] rounded-t-lg bg-gradient-to-t from-indigo-600 to-violet-500 transition-all" style={{ height: bar.h }} />
                              <span className="text-[11px] font-mono text-slate-500">{bar.day}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="md:col-span-5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">Department Distribution</p>
                        <div className="space-y-3">
                          {DEPT_BARS.map((d) => (
                            <div key={d.name}>
                              <div className="flex justify-between text-[11px] mb-1">
                                <span className="font-medium text-slate-700 dark:text-slate-300">{d.name}</span>
                                <span className="font-mono tabular-nums text-slate-500">{d.count}</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div className={`h-full rounded-full ${d.color}`} style={{ width: d.pct }} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeView === 'directory' && (
                  <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {DIRECTORY_PREVIEW.map((emp) => (
                        <div key={emp.name} className="p-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <img src={emp.avatar} alt={emp.name} referrerPolicy="no-referrer" className="w-9 h-9 rounded-full object-cover" />
                            <div>
                              <p className="text-xs font-semibold text-slate-900 dark:text-white">{emp.name}</p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {emp.role} · {emp.dept}
                              </p>
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {emp.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeView === 'payroll' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">Monthly Cycle Summary</p>
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                          <span className="text-slate-500">Gross Basic Salary</span>
                          <span className="font-mono font-semibold tabular-nums">$124,800.00</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                          <span className="text-slate-500">Allowances &amp; Bonuses</span>
                          <span className="font-mono font-semibold tabular-nums text-emerald-600">+$16,450.00</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                          <span className="text-slate-500">Tax &amp; Benefits</span>
                          <span className="font-mono font-semibold tabular-nums text-rose-600">-$29,662.50</span>
                        </div>
                        <div className="flex justify-between pt-2 font-bold text-slate-900 dark:text-white">
                          <span>Net Disbursement</span>
                          <span className="font-mono tabular-nums">$111,587.50</span>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">Recent Employee Statements</p>
                      <div className="space-y-2.5">
                        {DIRECTORY_PREVIEW.slice(0, 3).map((emp) => (
                          <div key={emp.name} className="flex items-center justify-between text-xs py-1">
                            <div className="flex items-center gap-2">
                              <img src={emp.avatar} alt={emp.name} referrerPolicy="no-referrer" className="w-6 h-6 rounded-full object-cover" />
                              <span className="font-medium text-slate-800 dark:text-slate-200">{emp.name}</span>
                            </div>
                            <span className="font-mono text-emerald-600 dark:text-emerald-400">Paid</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>

          {/* Floating Stat Card Bottom Right */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.35, delay: 0.2 }}
            className="hidden md:flex items-center gap-3 absolute -bottom-5 right-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 shadow-xl"
          >
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">Instant CSV &amp; PDF Reports</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Payslips, attendance &amp; headcount</p>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
