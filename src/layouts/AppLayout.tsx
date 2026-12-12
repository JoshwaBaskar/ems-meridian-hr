import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  LayoutDashboard,
  Users,
  Building2,
  Clock,
  CalendarDays,
  Wallet,
  BarChart3,
  ShieldCheck,
  FileText,
  UserCircle,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  BookOpen,
  Search,
  Bell,
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';
import { Avatar } from '../components/ui/Avatar';
import { StatusIndicator } from '../components/ui/StatusBadge';
import type { EmployeeSummary, LeaveRequest, UserRole } from '../types';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
  group: 'Overview' | 'Workforce' | 'HR Operations' | 'Administration';
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'HR', 'EMPLOYEE'], group: 'Overview' },
  { to: '/employees', label: 'Employees', icon: Users, roles: ['ADMIN', 'HR', 'EMPLOYEE'], group: 'Workforce' },
  { to: '/departments', label: 'Departments', icon: Building2, roles: ['ADMIN', 'HR', 'EMPLOYEE'], group: 'Workforce' },
  { to: '/attendance', label: 'Attendance', icon: Clock, roles: ['ADMIN', 'HR', 'EMPLOYEE'], group: 'HR Operations' },
  { to: '/leaves', label: 'Leave Requests', icon: CalendarDays, roles: ['ADMIN', 'HR', 'EMPLOYEE'], group: 'HR Operations' },
  { to: '/payroll', label: 'Payroll', icon: Wallet, roles: ['ADMIN', 'HR', 'EMPLOYEE'], group: 'HR Operations' },
  { to: '/reports', label: 'Reports & Analytics', icon: BarChart3, roles: ['ADMIN', 'HR'], group: 'HR Operations' },
  { to: '/users', label: 'User Accounts', icon: ShieldCheck, roles: ['ADMIN'], group: 'Administration' },
  { to: '/audit-logs', label: 'Audit Trail', icon: FileText, roles: ['ADMIN', 'HR'], group: 'Administration' },
  { to: '/profile', label: 'My Profile', icon: UserCircle, roles: ['ADMIN', 'HR', 'EMPLOYEE'], group: 'Administration' },
];

const GROUP_ORDER: NavItem['group'][] = ['Overview', 'Workforce', 'HR Operations', 'Administration'];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Global search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<EmployeeSummary[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Notifications popover state
  const [notifOpen, setNotifOpen] = useState(false);
  const [pendingNotifs, setPendingNotifs] = useState<LeaveRequest[]>([]);
  const notifRef = useRef<HTMLDivElement>(null);

  // Profile menu dropdown state
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    const isPriv = user.role === 'ADMIN' || user.role === 'HR';
    api
      .get<{ data: LeaveRequest[] }>('/leaves', {
        params: isPriv ? { status: 'PENDING' } : undefined,
      })
      .then((res) => {
        const list = isPriv
          ? res.data.data
          : res.data.data.filter((l) => l.status === 'PENDING' || l.status === 'APPROVED').slice(0, 5);
        setPendingNotifs(list);
      })
      .catch(() => {});
  }, [user, location.pathname]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .get<{ data: EmployeeSummary[] }>('/employees', {
          params: { search: searchQuery.trim(), limit: 6 },
        })
        .then((res) => setSearchResults(res.data.data))
        .catch(() => setSearchResults([]));
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  if (!user) return null;

  const isPrivileged = user.role === 'ADMIN' || user.role === 'HR';
  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const activeRoute = visibleNav.find((item) => location.pathname.startsWith(item.to));
  const displayName = user.employee?.full_name || user.email;
  const roleLabel = user.role === 'ADMIN' ? 'Administrator' : user.role === 'HR' ? 'HR Director' : 'Employee';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderSidebarInner = (isMobile: boolean) => {
    const isCompact = collapsed && !isMobile;
    return (
      <div className="flex flex-col h-full bg-[#111827] text-slate-300 select-none">
        {/* Brand Header */}
        <div className={`h-16 flex items-center border-b border-white/10 shrink-0 ${isCompact ? 'justify-center px-2' : 'justify-between px-4'}`}>
          <Link
            to="/dashboard"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 min-w-0"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-sm shadow-indigo-500/30 shrink-0">
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2.2">
                <path d="M4 18V6l8 6 8-6v12" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            {!isCompact && (
              <span className="text-base font-bold tracking-tight text-white whitespace-nowrap truncate">
                Meridian HR
              </span>
            )}
          </Link>

          {!isMobile ? (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors ${isCompact ? 'hidden' : ''}`}
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Expand button when compact */}
        {isCompact && !isMobile && (
          <div className="pt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Grouped Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Primary Sidebar">
          {GROUP_ORDER.map((group) => {
            const items = visibleNav.filter((i) => i.group === group);
            if (items.length === 0) return null;
            return (
              <div key={group} className="space-y-1">
                {!isCompact && (
                  <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-slate-500">
                    {group}
                  </p>
                )}
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      title={isCompact ? item.label : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `group flex items-center ${isCompact ? 'justify-center px-2' : 'gap-3 px-3'} py-2 rounded-lg text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                          isActive
                            ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                            : 'text-slate-300/85 hover:text-white hover:bg-white/[0.06]'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-105" />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            );
          })}

          <div className="pt-3 border-t border-white/10">
            <a
              href="/api/docs"
              target="_blank"
              rel="noreferrer"
              title={isCompact ? 'OpenAPI Docs' : undefined}
              className={`flex items-center ${isCompact ? 'justify-center px-2' : 'gap-3 px-3'} py-2 rounded-lg text-sm font-medium text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              {!isCompact && <span>OpenAPI Docs</span>}
            </a>
          </div>
        </nav>

        {/* Bottom User Profile Card */}
        <div className="p-3 border-t border-white/10 shrink-0">
          <div className={`flex items-center ${isCompact ? 'justify-center' : 'gap-3 px-2'} py-1.5`}>
            <Avatar src={user.employee?.avatar_url} name={displayName} size="sm" />
            {!isCompact && (
              <>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">{displayName}</p>
                  <p className="text-[11px] text-slate-400 truncate">{roleLabel}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/10 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-slate-950 text-[#0F172A] dark:text-slate-100">
      {/* Desktop Collapsible Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 76 : 256 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 z-30 border-r border-slate-800/80 overflow-hidden"
      >
        {renderSidebarInner(false)}
      </motion.aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-64 max-w-full z-50 shadow-2xl"
            >
              {renderSidebarInner(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Workspace */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ${
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-64'
        }`}
      >
        {/* Top Navigation Bar */}
        <header className="h-16 sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Left: Mobile Menu + Breadcrumbs */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden md:inline whitespace-nowrap">
                {activeRoute?.group || 'Workspace'}
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-700 hidden md:inline shrink-0" />
              <h1 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeRoute?.label || 'Meridian HR'}
              </h1>
            </nav>
          </div>

          {/* Center: Global Search Bar */}
          <div ref={searchRef} className="relative flex-1 max-w-md hidden sm:block">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search employees by name, ID, or email..."
              aria-label="Global employee search"
              className="w-full rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 pl-9 pr-3.5 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all"
            />
            <AnimatePresence>
              {searchOpen && searchQuery.trim().length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.14 }}
                  className="absolute left-0 right-0 mt-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden z-40"
                >
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      No employees matching &ldquo;{searchQuery}&rdquo;
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {searchResults.map((emp) => (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery('');
                            navigate(`/employees?view=${emp.id}`);
                          }}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar src={emp.avatar_url} name={emp.full_name} size="sm" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {emp.full_name}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {emp.designation_title} · {emp.department_name}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-[11px] text-slate-400 shrink-0">{emp.employee_code}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right: Quick Add, Notifications, Theme, User Menu */}
          <div className="flex items-center gap-2 shrink-0">
            {isPrivileged && (
              <button
                type="button"
                onClick={() => navigate('/employees?new=1')}
                className="hidden md:inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 text-white px-3.5 py-1.5 text-xs font-medium hover:bg-indigo-500 shadow-xs shadow-indigo-600/20 transition-all whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Employee</span>
              </button>
            )}

            {/* Notification Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="View notifications"
                className="relative p-2 rounded-xl border border-slate-200/90 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {pendingNotifs.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {pendingNotifs.length}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden z-40"
                  >
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {isPrivileged ? 'Pending Approvals' : 'Leave Updates'}
                      </span>
                      <Link
                        to="/leaves"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        View all
                      </Link>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                      {pendingNotifs.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-slate-500">
                          You&apos;re all caught up.
                        </div>
                      ) : (
                        pendingNotifs.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              navigate('/leaves');
                            }}
                            className="w-full px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                                {n.full_name} · {n.category}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                                {n.total_days} day(s) ({n.start_date})
                              </p>
                            </div>
                            <StatusIndicator status={n.status} />
                          </button>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Theme Switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 rounded-xl border border-slate-200/90 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* User Avatar Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                aria-label="Open profile menu"
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-xl border border-slate-200/90 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Avatar src={user.employee?.avatar_url} name={displayName} size="sm" />
                <div className="hidden xl:block text-left">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-none">{displayName}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-none">{roleLabel}</p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl py-1.5 z-40"
                  >
                    <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{displayName}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <UserCircle className="w-4 h-4 text-slate-400" />
                      <span>My Profile & Security</span>
                    </Link>
                    <a
                      href="/api/docs"
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <BookOpen className="w-4 h-4 text-slate-400" />
                      <span>API Documentation</span>
                    </a>
                    <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Animated Main Route Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
