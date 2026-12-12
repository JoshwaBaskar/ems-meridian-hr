import { motion } from 'motion/react';
import { Users, CheckCircle2, TrendingUp, Clock, CalendarCheck2 } from 'lucide-react';

const avatarAdmin = '/src/assets/images/avatar_admin_exec_1796979548271.jpg';
const avatarHr = '/src/assets/images/avatar_hr_director_1796979547857.jpg';
const avatarEng = '/src/assets/images/avatar_eng_lead_1796979547470.jpg';
const avatarPm = '/src/assets/images/avatar_product_mgr_1796979547863.jpg';
const avatarFin = '/src/assets/images/avatar_finance_analyst_1796979549838.jpg';

const PREVIEW_ACTIVITIES = [
  { name: 'Elena Vance', detail: 'Approved leave request · Engineering', time: '2m ago', avatar: avatarHr },
  { name: 'Marcus Thorne', detail: 'Checked in for morning shift · 08:54', time: '14m ago', avatar: avatarEng },
  { name: 'Priya Nair', detail: 'Monthly payroll cycle processed', time: '1h ago', avatar: avatarFin },
];

export function HeroDashboardPreview() {
  return (
    <div className="relative w-full">
      {/* Ambient indigo-violet glow behind preview */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 rounded-3xl bg-gradient-to-tr from-indigo-500/15 via-violet-500/10 to-sky-400/10 blur-2xl"
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
        className="relative"
      >
        <motion.div
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 shadow-2xl shadow-indigo-950/10 overflow-hidden backdrop-blur-sm"
        >
          {/* Window Chrome */}
          <div className="h-10 px-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
              PeopleFlow Workspace Overview
            </span>
            <div className="flex -space-x-1.5">
              {[avatarAdmin, avatarHr, avatarEng, avatarPm, avatarFin].map((src, idx) => (
                <img
                  key={idx}
                  src={src}
                  alt="Workspace team member"
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover ring-2 ring-white dark:ring-slate-900"
                />
              ))}
            </div>
          </div>

          {/* Dashboard Body */}
          <div className="p-5 space-y-4">
            {/* Top KPI Row */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Employees</span>
                  <Users className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                </div>
                <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">148</p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">+6.4% QoQ</p>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Present Today</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">94.6%</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">140 checked in</p>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Pending Leaves</span>
                  <CalendarCheck2 className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                </div>
                <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-1">4</p>
                <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium mt-0.5">Ready for review</p>
              </div>
            </div>

            {/* Growth & Attendance Visual */}
            <div className="rounded-xl bg-slate-50/80 dark:bg-slate-950/60 p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Workforce Growth &amp; Attendance</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">6-month headcount trajectory</p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Steady Growth
                </span>
              </div>
              <svg viewBox="0 0 360 96" className="w-full h-24 overflow-visible" role="img" aria-label="Workforce growth chart preview">
                <defs>
                  <linearGradient id="heroChartFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <line x1="0" y1="24" x2="360" y2="24" stroke="#e2e8f0" strokeOpacity="0.5" strokeDasharray="3 3" />
                <line x1="0" y1="56" x2="360" y2="56" stroke="#e2e8f0" strokeOpacity="0.5" strokeDasharray="3 3" />
                <path
                  d="M 8 78 C 52 72, 78 62, 120 56 C 164 50, 198 38, 240 32 C 282 26, 316 18, 352 14 L 352 92 L 8 92 Z"
                  fill="url(#heroChartFill)"
                />
                <path
                  d="M 8 78 C 52 72, 78 62, 120 56 C 164 50, 198 38, 240 32 C 282 26, 316 18, 352 14"
                  fill="none"
                  stroke="#4F46E5"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                {[
                  [8, 78],
                  [120, 56],
                  [240, 32],
                  [352, 14],
                ].map(([cx, cy], idx) => (
                  <circle key={idx} cx={cx} cy={cy} r="4" fill="#ffffff" stroke="#4F46E5" strokeWidth="2.5" />
                ))}
              </svg>
            </div>

            {/* Recent Activity List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>Recent Activities</span>
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Clock className="w-3 h-3" /> Live log
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {PREVIEW_ACTIVITIES.map((act) => (
                  <div key={act.name} className="py-2 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={act.avatar}
                        alt={act.name}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{act.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{act.detail}</p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">{act.time}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Floating Side Stat Accent */}
        <motion.div
          animate={{ y: [0, 5, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
          className="hidden sm:flex items-center gap-3 absolute -bottom-5 -left-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 shadow-lg"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900 dark:text-slate-100">Role-Based Security</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Admin · HR · Employee portals</p>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
