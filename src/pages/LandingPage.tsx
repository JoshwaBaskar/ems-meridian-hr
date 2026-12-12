import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Users,
  Clock,
  CalendarDays,
  Wallet,
  BarChart3,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Briefcase,
  UserCheck,
  Building2,
  ChevronDown,
  Lock,
  Layers,
  Activity,
  FileCheck2,
  Send,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { HeroDashboardPreview } from '../components/landing/HeroDashboardPreview';
import { ProductShowcaseSection } from '../components/landing/ProductShowcaseSection';
import { Modal } from '../components/ui/Modal';

const TRUST_PILLARS = [
  {
    title: 'Centralized employee management',
    desc: 'Every employee record, department, and designation organized in a single source of truth.',
    Icon: Users,
  },
  {
    title: 'Streamlined HR workflows',
    desc: 'Handle daily check-ins, leave approvals, and monthly payroll cycles without spreadsheets.',
    Icon: Layers,
  },
  {
    title: 'Secure role-based access',
    desc: 'Strict Admin, HR, and Employee permissions enforced across both frontend and API routes.',
    Icon: Lock,
  },
  {
    title: 'Real-time workforce insights',
    desc: 'Interactive attendance, department distribution, and hiring analytics updated live.',
    Icon: Activity,
  },
];

const FEATURES = [
  {
    title: 'Employee Management',
    desc: 'Manage employee profiles, personal details, departments and designations.',
    Icon: Users,
    tint: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
  },
  {
    title: 'Attendance Tracking',
    desc: 'Monitor daily attendance, check-ins, check-outs and working hours.',
    Icon: Clock,
    tint: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
  },
  {
    title: 'Leave Management',
    desc: 'Simplify leave applications, approvals and leave balances.',
    Icon: CalendarDays,
    tint: 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400',
  },
  {
    title: 'Payroll Management',
    desc: 'Organize salary records, allowances, deductions and payslips.',
    Icon: Wallet,
    tint: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
  },
  {
    title: 'Analytics Dashboard',
    desc: 'Understand workforce trends through interactive charts and reports.',
    Icon: BarChart3,
    tint: 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400',
  },
  {
    title: 'Role-Based Access',
    desc: 'Securely manage Admin, HR and Employee permissions.',
    Icon: ShieldCheck,
    tint: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Set Up Your Workspace',
    desc: 'Configure your organization and departments.',
    Icon: Building2,
  },
  {
    step: '02',
    title: 'Manage Your Workforce',
    desc: 'Add employees and organize HR operations.',
    Icon: Users,
  },
  {
    step: '03',
    title: 'Track and Improve',
    desc: 'Monitor performance, attendance and workforce analytics.',
    Icon: BarChart3,
  },
];

const ROLES = [
  {
    role: 'ADMIN',
    title: 'System Administrator',
    desc: 'Complete organizational control, user management, analytics and configuration.',
    Icon: ShieldCheck,
    accent: 'from-indigo-600 to-violet-600',
    items: [
      'Full employee lifecycle & directory governance',
      'User account provisioning & RBAC assignments',
      'Organization-wide reports & security audit logs',
    ],
  },
  {
    role: 'HR',
    title: 'HR Operations',
    desc: 'Manage employee records, attendance, leaves and payroll.',
    Icon: Briefcase,
    accent: 'from-violet-600 to-indigo-600',
    items: [
      'Department & designation management',
      'Attendance calendar adjustments & leave approvals',
      'Monthly payroll cycle generation & PDF slips',
    ],
  },
  {
    role: 'EMPLOYEE',
    title: 'Employee Self-Service',
    desc: 'Access personal profiles, attendance, leave applications and payslips.',
    Icon: UserCheck,
    accent: 'from-emerald-600 to-teal-600',
    items: [
      'One-click daily check-in and check-out',
      'Leave balance tracking & request submissions',
      'Instant salary slip access & personal updates',
    ],
  },
];

const WHY_POINTS = [
  'Centralized employee records.',
  'Faster HR operations.',
  'Improved workforce visibility.',
  'Secure authentication.',
  'Simplified attendance and leave workflows.',
  'Data-driven reporting.',
];

const OUTCOME_BENEFITS = [
  {
    audience: 'Leadership & Operations',
    title: 'Unified People Visibility',
    desc: 'Eliminate fragmented spreadsheets by keeping headcount, department budgets, and attendance punctuality in one live executive view.',
    highlight: 'Single Source of Truth',
    Icon: BarChart3,
  },
  {
    audience: 'HR & Finance Teams',
    title: 'Streamlined Payroll & Leave Cycles',
    desc: 'Generate monthly pay runs from verified employee records, apply allowances and tax withholdings consistently, and issue PDF slips.',
    highlight: 'Automated Monthly Runs',
    Icon: FileCheck2,
  },
  {
    audience: 'Every Team Member',
    title: 'Transparent Self-Service Portal',
    desc: 'Give employees direct access to their work schedule, remaining leave allowances, personal details, and downloadable pay statements.',
    highlight: 'Zero Back-and-Forth',
    Icon: UserCheck,
  },
];

const FAQ_ITEMS = [
  {
    q: 'What is PeopleFlow?',
    a: 'PeopleFlow is an integrated Employee Management System (EMS) that brings together employee records, departments, daily attendance tracking, leave approvals, payroll generation, and workforce analytics in a single secure web platform.',
  },
  {
    q: 'Who can use the platform?',
    a: 'PeopleFlow is built for growing organizations, HR teams, operations managers, and employees who need a structured workspace for daily check-ins, time-off requests, payroll slips, and headcount reporting.',
  },
  {
    q: 'Does the system support different user roles?',
    a: 'Yes. PeopleFlow enforces strict Role-Based Access Control (RBAC) across Admin, HR, and Employee accounts so each user only sees the modules, records, and administrative controls appropriate for their role.',
  },
  {
    q: 'Can employees apply for leave?',
    a: 'Yes. Employees can view their remaining Casual, Sick, Earned, and Unpaid leave balances in real time, submit multi-day leave requests with context, and track approval or rejection status.',
  },
  {
    q: 'Can HR track attendance?',
    a: 'Yes. HR and Administrators can monitor daily check-ins and check-outs, review late arrivals and working hours on an interactive monthly calendar, adjust entries when needed, and export monthly attendance summaries.',
  },
  {
    q: 'Is employee data secure?',
    a: 'Yes. Authentication uses JWT bearer tokens kept in memory, passwords are hashed with BCrypt, sensitive administrative actions are captured in an immutable security audit trail, and role permissions are verified server-side on every API endpoint.',
  },
  {
    q: 'Can I access the platform on mobile?',
    a: 'Yes. Both the public site and the internal PeopleFlow workspace are fully responsive across desktop, tablet, and mobile viewports with collapsible navigation and adaptive layouts.',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    teamSize: '15-50',
    message: '',
  });
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [contactError, setContactError] = useState('');

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    if (!contactForm.name.trim() || !contactForm.email.includes('@') || !contactForm.message.trim()) {
      setContactError('Please enter your name, a valid work email, and a short message.');
      return;
    }
    setContactSubmitted(true);
    showToast('Inquiry received. Our team will follow up via email.');
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100">
      <LandingNavbar />

      {/* Hero Section */}
      <section id="home" className="relative overflow-hidden pt-12 pb-20 sm:pt-20 sm:pb-28">
        {/* Subtle Gradient Ambient Shapes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 right-0 w-[680px] h-[520px] rounded-full bg-gradient-to-bl from-indigo-500/12 via-violet-500/10 to-transparent blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-32 -left-40 w-[520px] h-[420px] rounded-full bg-gradient-to-tr from-sky-500/10 via-indigo-500/8 to-transparent blur-3xl"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Left Hero Copy */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 space-y-7"
          >
            <div className="space-y-4">
              <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
                Modern Employee Management Platform
              </p>
              <h1 className="text-[clamp(2.25rem,4.3vw,3.75rem)] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08] [text-wrap:balance]">
                Manage Your People.{' '}
                <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                  Empower Your Business.
                </span>
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                One intelligent platform to simplify employee management, streamline HR operations, track attendance, manage payroll, and build a more productive workforce.
              </p>
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3.5">
              {user ? (
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-6 py-3 text-sm font-semibold hover:from-indigo-500 hover:to-violet-500 shadow-lg shadow-indigo-600/20 whitespace-nowrap transition-all"
                >
                  <span>Open Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-6 py-3 text-sm font-semibold hover:from-indigo-500 hover:to-violet-500 shadow-lg shadow-indigo-600/20 whitespace-nowrap transition-all"
                >
                  <span>Get Started Free</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}

              <a
                href="#features"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-6 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
              >
                <span>Explore Features</span>
              </a>
            </div>

            {/* Trust Indicators */}
            <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs font-medium text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                Simplified HR operations.
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                Smart workforce management.
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                Secure employee data.
              </span>
            </div>
          </motion.div>

          {/* Right Floating Dashboard Preview */}
          <div className="lg:col-span-6">
            <HeroDashboardPreview />
          </div>
        </div>
      </section>

      {/* Trusted Operational Pillars */}
      <section className="py-12 bg-[#F8FAFC] dark:bg-slate-900/50 border-y border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {TRUST_PILLARS.map((pillar, idx) => {
              const Icon = pillar.Icon;
              return (
                <motion.div
                  key={pillar.title}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.25, delay: idx * 0.05 }}
                  className="flex items-start gap-3.5"
                >
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 shadow-xs">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{pillar.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{pillar.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 sm:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.3 }}
            className="text-center max-w-2xl mx-auto space-y-3 mb-14"
          >
            <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
              Platform Capabilities
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Everything Your Workforce Needs
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-400">
              Powerful tools to manage your entire employee lifecycle in one place.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((feat, idx) => {
              const Icon = feat.Icon;
              return (
                <motion.div
                  key={feat.title}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.25, delay: idx * 0.05 }}
                  whileHover={{ y: -3 }}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-lg hover:border-indigo-200/90 dark:hover:border-indigo-900/60 transition-all"
                >
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-5 ${feat.tint}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">{feat.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">{feat.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Product Showcase Section */}
      <ProductShowcaseSection />

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 sm:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.3 }}
            className="text-center max-w-2xl mx-auto space-y-3 mb-14"
          >
            <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
              How It Works
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Launch Your HR Workspace in Three Steps
            </h2>
          </motion.div>

          {/* Horizontal Timeline on Desktop, Vertical on Mobile */}
          <div className="relative grid grid-cols-1 md:grid-cols-3 gap-8">
            <div
              aria-hidden="true"
              className="hidden md:block absolute top-11 left-[16%] right-[16%] h-px bg-gradient-to-r from-indigo-200 via-violet-300 to-indigo-200 dark:from-indigo-900 dark:via-violet-800 dark:to-indigo-900"
            />
            {HOW_IT_WORKS.map((item, idx) => {
              const Icon = item.Icon;
              return (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.25, delay: idx * 0.08 }}
                  className="relative flex md:flex-col md:items-center md:text-center gap-4 md:gap-5"
                >
                  <div className="relative z-10 w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/20 shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                      Step {item.step}
                    </p>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{item.title}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-xs">
                      {item.desc}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Role-Based Solutions */}
      <section id="solutions" className="py-20 sm:py-28 bg-[#F8FAFC] dark:bg-slate-950/60 border-y border-slate-200/70 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.3 }}
            className="text-center max-w-2xl mx-auto space-y-3 mb-14"
          >
            <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
              Role-Based Solutions
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Tailored Access for Every Member of Your Team
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-400">
              Dedicated permissions and focused workflows for Administrators, HR Directors, and Employees.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {ROLES.map((r, idx) => {
              const Icon = r.Icon;
              return (
                <motion.div
                  key={r.role}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.28, delay: idx * 0.06 }}
                  whileHover={{ y: -3 }}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 flex flex-col justify-between gap-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-lg transition-all"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${r.accent} text-white flex items-center justify-center shadow-sm`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {r.role}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-xl font-bold text-slate-900 dark:text-white">{r.title}</h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">{r.desc}</p>
                    </div>

                    <ul className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {r.items.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to={user ? '/dashboard' : '/login'}
                    className="inline-flex items-center justify-center gap-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <span>{user ? 'Open Workspace' : `Sign In as ${r.role}`}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why Choose PeopleFlow? */}
      <section id="about" className="py-20 sm:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.3 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
                Why Choose PeopleFlow?
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                Operational Precision Without Administrative Friction
              </h2>
              <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                Designed to eliminate manual spreadsheets and scattered HR tools with a cohesive, security-first platform.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {WHY_POINTS.map((point) => (
                <div
                  key={point}
                  className="flex items-center gap-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>{point}</span>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Right Visual */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-6"
          >
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 p-6 shadow-xl shadow-slate-950/[0.04] space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">Leave &amp; Attendance Calendar</p>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">Live Shift &amp; Balance Clarity</h3>
                </div>
                <CalendarDays className="w-5 h-5 text-indigo-500" />
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Casual Leave', rem: '10 / 12 left', pct: '16%', bar: 'bg-indigo-500' },
                  { label: 'Sick Leave', rem: '7 / 8 left', pct: '12%', bar: 'bg-rose-500' },
                  { label: 'Earned Leave', rem: '14 / 18 left', pct: '22%', bar: 'bg-emerald-500' },
                ].map((b) => (
                  <div key={b.label} className="rounded-xl bg-white dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{b.label}</p>
                    <p className="text-xs font-bold font-mono text-slate-900 dark:text-white mt-1 tabular-nums">{b.rem}</p>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-2 overflow-hidden">
                      <div className={`h-full rounded-full ${b.bar}`} style={{ width: b.pct }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>Monthly Attendance Overview</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">On Track</span>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: 21 }).map((_, idx) => {
                    const color =
                      idx % 11 === 9
                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                        : idx % 13 === 12
                        ? 'bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300'
                        : 'bg-emerald-100/90 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300';
                    return (
                      <div
                        key={idx}
                        className={`h-7 rounded-lg flex items-center justify-center text-[11px] font-mono font-semibold tabular-nums ${color}`}
                      >
                        {idx + 1}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Product Benefits / Operational Outcomes (replaces fabricated testimonials) */}
      <section className="py-20 sm:py-24 bg-[#F8FAFC] dark:bg-slate-900/50 border-y border-slate-200/70 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
            <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
              Built for Modern Teams
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Measurable Operational Benefits Across Your Organization
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {OUTCOME_BENEFITS.map((item, idx) => {
              const Icon = item.Icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.25, delay: idx * 0.05 }}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">{item.audience}</span>
                      <Icon className="w-4 h-4 text-slate-400" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{item.title}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                  </div>
                  <p className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    Outcome · <span className="text-slate-900 dark:text-slate-200 font-semibold">{item.highlight}</span>
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ Accordion Section */}
      <section id="faq" className="py-20 sm:py-28">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-3 mb-12">
            <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
              Frequently Asked Questions
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Answers About PeopleFlow
            </h2>
          </div>

          <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border-y border-slate-200/80 dark:border-slate-800">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-4 text-left py-1 text-sm sm:text-base font-semibold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-indigo-600' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <p className="pt-2.5 pb-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contact / Workspace Inquiry Section */}
      <section id="contact" className="py-16 sm:py-24 bg-[#F8FAFC] dark:bg-slate-900/50 border-t border-slate-200/80 dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
              Contact Us
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Have Questions About Rolling Out PeopleFlow?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Send our onboarding specialists a message about your department structure, payroll setup, or role-based access requirements.
            </p>
            <div className="pt-2 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <p className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Self-hosted or cloud deployment ready</span>
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>OpenAPI documentation included</span>
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xs">
            {contactSubmitted ? (
              <div className="py-8 text-center space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Thank You for Reaching Out</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  Your message has been logged. You can also sign in right away to explore the workspace.
                </p>
                <div className="pt-2 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setContactSubmitted(false);
                      setContactForm({ name: '', email: '', teamSize: '15-50', message: '' });
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Send Another Message
                  </button>
                  <Link
                    to={user ? '/dashboard' : '/login'}
                    className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-500"
                  >
                    {user ? 'Open Dashboard' : 'Sign In'}
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-4">
                {contactError && (
                  <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/40 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                    {contactError}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Full Name *
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={contactForm.name}
                      onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                      placeholder="Jordan Blake"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Work Email *
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={contactForm.email}
                      onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                      placeholder="name@company.com"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="contact-size" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Organization Size
                  </label>
                  <select
                    id="contact-size"
                    value={contactForm.teamSize}
                    onChange={(e) => setContactForm({ ...contactForm, teamSize: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                  >
                    <option value="1-15">1 – 15 employees</option>
                    <option value="15-50">15 – 50 employees</option>
                    <option value="51-250">51 – 250 employees</option>
                    <option value="250+">250+ employees</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="contact-message" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Message *
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={3}
                    value={contactForm.message}
                    onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                    placeholder="Tell us about your team and HR workflow needs..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-5 py-2.5 text-sm font-semibold hover:from-indigo-500 hover:to-violet-500 shadow-sm shadow-indigo-600/20 transition-all"
                >
                  <Send className="w-4 h-4" />
                  <span>Send Message</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Final Call-to-Action */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto rounded-3xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-violet-600 px-6 py-14 sm:px-12 sm:py-20 text-center text-white shadow-2xl shadow-indigo-600/20 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white/10 blur-2xl"
          />
          <div className="relative max-w-2xl mx-auto space-y-6">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight [text-wrap:balance]">
              Make Employee Management Effortless.
            </h2>
            <p className="text-base text-indigo-100 leading-relaxed">
              Bring your people, processes and workforce insights together with PeopleFlow.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
              {user ? (
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl bg-white text-indigo-700 px-6 py-3 text-sm font-semibold hover:bg-indigo-50 shadow-sm whitespace-nowrap transition-colors"
                >
                  <span>Open Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-xl bg-white text-indigo-700 px-6 py-3 text-sm font-semibold hover:bg-indigo-50 shadow-sm whitespace-nowrap transition-colors"
                  >
                    <span>Get Started</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 text-white px-6 py-3 text-sm font-semibold hover:bg-white/20 backdrop-blur-xs whitespace-nowrap transition-colors"
                  >
                    <span>Sign In</span>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white">
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2.2">
                  <path d="M4 18V6l8 6 8-6v12" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                PeopleFlow
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs">
              Modern Employee Management System uniting employee directories, attendance calendars, leave workflows, payroll slips, and analytics.
            </p>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Product</h3>
            <ul className="space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <li><a href="#features" className="hover:text-indigo-600 dark:hover:text-indigo-400">Features</a></li>
              <li><a href="#showcase" className="hover:text-indigo-600 dark:hover:text-indigo-400">Workspace Preview</a></li>
              <li><a href="#how-it-works" className="hover:text-indigo-600 dark:hover:text-indigo-400">How It Works</a></li>
              <li><a href="#faq" className="hover:text-indigo-600 dark:hover:text-indigo-400">FAQ</a></li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Solutions</h3>
            <ul className="space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <li><a href="#solutions" className="hover:text-indigo-600 dark:hover:text-indigo-400">Administrator Control</a></li>
              <li><a href="#solutions" className="hover:text-indigo-600 dark:hover:text-indigo-400">HR Operations</a></li>
              <li><a href="#solutions" className="hover:text-indigo-600 dark:hover:text-indigo-400">Employee Self-Service</a></li>
              <li><a href="/api/docs" target="_blank" rel="noreferrer" className="hover:text-indigo-600 dark:hover:text-indigo-400">API Documentation</a></li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Contact &amp; Legal</h3>
            <ul className="space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <li><a href="#contact" className="hover:text-indigo-600 dark:hover:text-indigo-400">Contact Team</a></li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal('terms')}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400"
                >
                  Terms and Conditions
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-900 py-5 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <p>© {new Date().getFullYear()} PeopleFlow. All rights reserved.</p>
            <p>Employee Management System</p>
          </div>
        </div>
      </footer>

      {/* Privacy & Terms Modal */}
      <Modal
        open={Boolean(legalModal)}
        onClose={() => setLegalModal(null)}
        title={legalModal === 'privacy' ? 'Privacy Policy' : 'Terms and Conditions'}
        maxWidthClass="max-w-lg"
      >
        {legalModal === 'privacy' ? (
          <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              PeopleFlow stores employee directory profiles, attendance logs, leave requests, payroll records, and audit trails strictly within your configured workspace database.
            </p>
            <p>
              Access to personnel and compensation data is protected by encrypted password hashing, JWT authentication, and server-side role-based access control.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              Authorized organization administrators are responsible for assigning Admin, HR, and Employee roles and maintaining appropriate internal access policies.
            </p>
            <p>
              All administrative actions, user provisioning changes, and payroll runs are recorded in the workspace audit trail for compliance verification.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
