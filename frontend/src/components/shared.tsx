'use client';

import React, { useState, useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCurrentDateStrings } from '@/lib/date-utils';
import {
  usePawCare,
  getDashboardRouteForRole,
  type FrontendRole,
} from '@/context/PawCareContext';
import {
  Home,
  Calendar,
  PawPrint,
  Scissors,
  Users,
  ShieldCheck,
  BarChart3,
  Settings,
  LogOut,
  Bot,
  ClipboardList,
  Star,
  CreditCard,
  Bell,
  Menu,
  X,
  FileText,
  HelpCircle,
  Clock,
} from 'lucide-react';

// ── Reusable Footer (Required across public & dashboard layouts) ──
export function SiteFooter({ compact = false }: { compact?: boolean }) {
  return (
    <footer
      className={`bg-[#240702] text-white ${
        compact ? 'px-6 py-5 rounded-3xl mt-8' : 'px-6 py-10 md:px-16'
      }`}
    >
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
        <div>
          <p className="text-lg font-black tracking-tight">
            PawCare<span className="text-[#F26419]">Hub.</span>
          </p>
          <p className="text-xs text-white/60 mt-0.5">
            Smart Pet Services Booking &amp; Management System
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-white/75">
          <Link href="/" className="hover:text-[#FFBE6B] transition">
            Home
          </Link>
          <Link href="/services" className="hover:text-[#FFBE6B] transition">
            Services
          </Link>
          <Link href="/faq" className="hover:text-[#FFBE6B] transition">
            FAQ
          </Link>
          <Link href="/about" className="hover:text-[#FFBE6B] transition">
            About
          </Link>
        </div>

        <div className="text-xs text-white/70 sm:text-right">
          <p>© 2026 PawCare Hub. All Rights Reserved.</p>
          <p className="font-semibold text-[#FFA364] mt-0.5">
            Developed by Farhana Karim Labonno.
          </p>
        </div>
      </div>
    </footer>
  );
}

// ── Public Top Navigation Header ──
export function PublicHeader() {
  const { user, logout } = usePawCare();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/services', label: 'Services' },
    { href: '/faq', label: 'FAQ' },
    { href: '/about', label: 'About' },
  ];

  return (
    <header className="bg-[#240702] text-white sticky top-0 z-40 border-b border-white/10">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 md:px-10">
        <Link
          href="/"
          className="flex items-center gap-2 text-2xl font-black tracking-tight"
        >
          <span>🐾</span>
          <span>
            PawCare<span className="text-[#F26419]">Hub.</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-7 text-sm font-semibold md:flex">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`transition ${
                pathname === item.href
                  ? 'text-[#F26419]'
                  : 'text-white/80 hover:text-[#FFBE6B]'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <Link
                href={getDashboardRouteForRole(user.role)}
                className="rounded-full bg-[#F26419] px-5 py-2 text-sm font-bold text-white shadow-lg shadow-orange-500/20 hover:bg-[#d9560f] transition"
              >
                Dashboard ({user.name})
              </Link>
              <button
                onClick={() => logout()}
                className="rounded-full border border-white/30 px-4 py-2 text-sm text-white/80 hover:bg-white/10 transition"
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-full border border-white/30 px-5 py-2 text-sm font-semibold hover:bg-white/10 transition"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="rounded-full bg-[#F26419] px-5 py-2 text-sm font-bold text-white shadow-lg shadow-orange-500/20 hover:bg-[#d9560f] transition"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden p-2 rounded-xl text-white/80 hover:bg-white/10"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-white/10 px-6 py-4 space-y-3 bg-[#240702]">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-semibold text-white/85 hover:text-[#F26419]"
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-2 flex gap-3 border-t border-white/10">
            {user ? (
              <Link
                href={getDashboardRouteForRole(user.role)}
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center rounded-xl bg-[#F26419] py-2.5 text-sm font-bold text-white"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-xl border border-white/30 py-2.5 text-sm font-semibold"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-xl bg-[#F26419] py-2.5 text-sm font-bold text-white"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

// ── Sidebar Navigation Config (Assist Design Language) ──
interface NavItem {
  label: string;
  icon: ReactNode;
  href: string;
  roles: FrontendRole[];
}

const navItems: NavItem[] = [
  // Owner
  { label: 'Dashboard', icon: <Home size={18} />, href: '/dashboard', roles: ['owner'] },
  { label: 'My Pets', icon: <PawPrint size={18} />, href: '/pets', roles: ['owner'] },
  { label: 'Browse Services', icon: <Scissors size={18} />, href: '/services', roles: ['owner'] },
  { label: 'My Bookings', icon: <Calendar size={18} />, href: '/bookings', roles: ['owner'] },
  { label: 'Payments & Receipts', icon: <CreditCard size={18} />, href: '/payments', roles: ['owner'] },
  { label: 'Vet Records', icon: <FileText size={18} />, href: '/vet-records', roles: ['owner'] },
  { label: 'My Reviews', icon: <Star size={18} />, href: '/reviews', roles: ['owner'] },
  { label: 'AI Pet Care Hub', icon: <Bot size={18} />, href: '/ai', roles: ['owner'] },

  // Veterinarian
  { label: 'Dashboard', icon: <Home size={18} />, href: '/vet-dashboard', roles: ['vet'] },
  { label: 'Appointments', icon: <Calendar size={18} />, href: '/vet-appointments', roles: ['vet'] },
  { label: 'Patient Records', icon: <ClipboardList size={18} />, href: '/patient-records', roles: ['vet'] },
  { label: 'Availability', icon: <Clock size={18} />, href: '/vet-availability', roles: ['vet'] },

  // Service Staff
  { label: 'Dashboard', icon: <Home size={18} />, href: '/provider-dashboard', roles: ['provider'] },
  { label: 'My Services', icon: <Scissors size={18} />, href: '/provider-services', roles: ['provider'] },
  { label: 'Booking Queue', icon: <Calendar size={18} />, href: '/provider-bookings', roles: ['provider'] },
  { label: 'Availability', icon: <Clock size={18} />, href: '/provider-availability', roles: ['provider'] },

  // Admin
  { label: 'Dashboard', icon: <Home size={18} />, href: '/admin-dashboard', roles: ['admin'] },
  { label: 'Users & Staff', icon: <Users size={18} />, href: '/admin-users', roles: ['admin'] },
  { label: 'Depts & Approvals', icon: <ShieldCheck size={18} />, href: '/admin-approvals', roles: ['admin'] },
  { label: 'All Bookings', icon: <Calendar size={18} />, href: '/admin-bookings', roles: ['admin'] },
  { label: 'Payments', icon: <CreditCard size={18} />, href: '/admin-payments', roles: ['admin'] },
  { label: 'Reviews', icon: <Star size={18} />, href: '/admin-reviews', roles: ['admin'] },
  { label: 'Analytics', icon: <BarChart3 size={18} />, href: '/admin-analytics', roles: ['admin'] },

  // Shared
  { label: 'Profile Settings', icon: <Settings size={18} />, href: '/profile', roles: ['owner', 'vet', 'provider', 'admin'] },
  { label: 'Help & FAQ', icon: <HelpCircle size={18} />, href: '/faq', roles: ['owner', 'vet', 'provider', 'admin'] },
];

// ── AppShell: Protected Role Shell with Bento Sidebar, Top Header, Notifications & Footer ──
export function AppShell({
  children,
  allowedRoles,
  title,
}: {
  children: ReactNode;
  allowedRoles?: FrontendRole[];
  title?: string;
}) {
  const {
    user,
    authLoading,
    notifications,
    unreadCount,
    logout,
    markNotificationRead,
    markAllNotificationsRead,
  } = usePawCare();
  const pathname = usePathname();
  const router = useRouter();
  const { greeting } = useCurrentDateStrings();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    const closeDropdown = () => setNotifOpen(false);
    document.addEventListener('click', closeDropdown);
    return () => document.removeEventListener('click', closeDropdown);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
      return;
    }
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      router.replace(getDashboardRouteForRole(user.role));
    }
  }, [authLoading, user, allowedRoles, pathname, router]);

  if (authLoading || !user || (allowedRoles && !allowedRoles.includes(user.role))) {
    return (
      <div className="min-h-screen bg-[#240702] flex items-center justify-center">
        <div className="text-center text-white space-y-3">
          <div className="w-16 h-16 rounded-3xl bg-[#F26419] mx-auto flex items-center justify-center text-3xl animate-pulse shadow-xl shadow-orange-500/30">
            🐾
          </div>
          <p className="font-bold text-sm tracking-wide">
            Loading PawCare Hub...
          </p>
        </div>
      </div>
    );
  }

  const filteredNav = navItems.filter((item) => item.roles.includes(user.role));
  const roleLabel =
    user.role === 'owner'
      ? 'Pet Owner'
      : user.role === 'vet'
        ? 'Veterinarian'
        : user.role === 'provider'
          ? 'Service Staff'
          : 'Administrator';

  return (
    <div className="flex min-h-screen bg-[#FBFBE8]/60 text-[#240702]">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Espresso Bento Sidebar */}
      <aside
        className={`
          fixed lg:sticky top-0 left-0 z-50 h-screen lg:h-[calc(100vh-24px)]
          w-[260px] bg-[#240702] text-white flex flex-col shrink-0
          rounded-r-3xl lg:rounded-3xl lg:m-3
          transform transition-transform duration-300
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Brand */}
        <div className="px-6 pt-6 pb-4 flex items-center gap-3">
          <Link href="/" className="flex items-center gap-3 flex-1 min-w-0">
            <span className="text-3xl">🐾</span>
            <div>
              <h1 className="text-lg font-bold text-white leading-tight">
                PawCare Hub
              </h1>
              <p className="text-xs text-white/50">Smart Pet Services</p>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="ml-auto lg:hidden text-white/60 hover:text-white"
            aria-label="Close Sidebar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
          {filteredNav.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[#F26419] text-white shadow-lg shadow-orange-500/30 font-semibold'
                    : 'text-white/75 hover:text-white hover:bg-white/10'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="px-4 pb-5 pt-3 border-t border-white/10">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-[#F26419] flex items-center justify-center text-sm font-black shrink-0">
              {user.name[0]?.toUpperCase() || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{user.name}</p>
              <p className="text-xs text-white/60">{roleLabel}</p>
            </div>
          </div>
          <button
            onClick={async () => {
              await logout();
              router.replace('/login');
            }}
            className="w-full flex items-center gap-2 px-4 py-2 rounded-xl text-sm text-white/70 hover:text-white hover:bg-white/10 transition"
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-white/95 backdrop-blur border-b border-gray-100 flex items-center px-4 lg:px-8 gap-4 sticky top-0 z-30">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden text-gray-700 p-1.5 rounded-lg hover:bg-gray-100"
            aria-label="Open Sidebar"
          >
            <Menu size={22} />
          </button>

          <div className="flex-1 min-w-0">
            <h2 className="text-base lg:text-xl font-extrabold text-[#F26419] truncate">
              {title || `${greeting}, ${user.name.toUpperCase()} 🐾`}
            </h2>
          </div>

          <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full bg-[#E6D7FF] text-[#310E68] text-xs font-bold">
            {roleLabel}
          </span>

          {/* Notifications Bell */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setNotifOpen(!notifOpen)}
              className="relative p-2 rounded-xl hover:bg-gray-100 transition"
              aria-label="Notifications"
            >
              <Bell size={20} className="text-gray-700" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-[#F26419] text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-full mt-2 bg-white rounded-2xl shadow-2xl border border-gray-100 w-80 max-h-96 overflow-y-auto z-50">
                <div className="p-3.5 border-b flex items-center justify-between">
                  <h3 className="text-sm font-bold text-gray-900">
                    Notifications ({unreadCount} unread)
                  </h3>
                  {unreadCount > 0 && (
                    <button
                      onClick={() => markAllNotificationsRead()}
                      className="text-xs font-semibold text-[#F26419] hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="p-5 text-sm text-gray-400 text-center">
                    No notifications yet
                  </p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        if (!n.isRead) void markNotificationRead(n.id);
                      }}
                      className={`px-4 py-3 border-b last:border-0 cursor-pointer hover:bg-gray-50 transition ${
                        !n.isRead ? 'bg-[#FFBE6B]/15' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-gray-900">
                          {n.title}
                        </p>
                        {!n.isRead && (
                          <span className="w-2 h-2 rounded-full bg-[#F26419] mt-1.5 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-gray-600 mt-0.5">
                        {n.message}
                      </p>
                      <p className="text-[10px] text-gray-400 mt-1">
                        {new Date(n.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </header>

        {/* Page Body + Persistent Attribution Footer */}
        <main className="flex-1 p-4 lg:p-8 flex flex-col justify-between">
          <div>{children}</div>
          <SiteFooter compact />
        </main>
      </div>
    </div>
  );
}

// ── StatCard ──
const STAT_COLOR_PRESETS: Record<string, string> = {
  teal: 'bg-[#C8E283]',
  green: 'bg-[#C8E283]',
  blue: 'bg-[#E6D7FF]',
  purple: 'bg-[#E6D7FF]',
  amber: 'bg-[#FFBE6B]',
  pink: 'bg-[#FAD4E8]',
};

export function StatCard({
  label,
  value,
  icon,
  color = 'bg-[#E6D7FF]',
  trend,
  className = '',
}: {
  label: string;
  value: string | number;
  icon: ReactNode;
  color?: string;
  trend?: string;
  className?: string;
}) {
  const bgClass = STAT_COLOR_PRESETS[color] || color;
  return (
    <div className={`${bgClass} rounded-3xl p-5 shadow-xs ${className}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
            {label}
          </p>
          <p className="text-2xl lg:text-3xl font-black mt-1 text-[#240702]">
            {value}
          </p>
          {trend && <p className="text-xs text-gray-600 mt-1">{trend}</p>}
        </div>
        <div className="p-2.5 rounded-2xl bg-white/70">{icon}</div>
      </div>
    </div>
  );
}

// ── StatusBadge ──
const statusColors: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-800',
  Pending: 'bg-yellow-100 text-yellow-800',
  CONFIRMED: 'bg-blue-100 text-blue-800',
  Confirmed: 'bg-blue-100 text-blue-800',
  COMPLETED: 'bg-[#C8E283] text-emerald-950',
  Completed: 'bg-[#C8E283] text-emerald-950',
  CANCELLED: 'bg-red-100 text-red-700',
  Cancelled: 'bg-red-100 text-red-700',
  REJECTED: 'bg-red-100 text-red-700',
  PAID: 'bg-green-100 text-green-800',
  Paid: 'bg-green-100 text-green-800',
  UNPAID: 'bg-gray-100 text-gray-700',
  PENDING_GATEWAY: 'bg-amber-100 text-amber-800',
  FAILED: 'bg-red-100 text-red-700',
  Failed: 'bg-red-100 text-red-700',
  REFUNDED: 'bg-orange-100 text-orange-800',
  AVAILABLE: 'bg-[#C8E283] text-emerald-950',
  RESERVED: 'bg-[#FFBE6B] text-amber-950',
  UNAVAILABLE: 'bg-gray-200 text-gray-600',
  ACTIVE: 'bg-green-100 text-green-800',
  SUSPENDED: 'bg-red-100 text-red-700',
  DEACTIVATED: 'bg-gray-200 text-gray-600',
  Healthy: 'bg-[#C8E283] text-emerald-950',
  'Under Treatment': 'bg-[#FFA364] text-orange-950',
  'Needs Attention': 'bg-yellow-100 text-yellow-800',
  Critical: 'bg-red-100 text-red-700',
  APPROVED: 'bg-green-100 text-green-800',
};

export function StatusBadge({ status }: { status: string }) {
  const color = statusColors[status] || 'bg-gray-100 text-gray-700';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${color}`}
    >
      {status}
    </span>
  );
}

// ── Modal ──
export function Modal({
  open,
  onClose,
  title,
  children,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  if (!open) return null;
  const widths = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div
        className={`relative bg-white rounded-3xl shadow-2xl w-full ${widths[size]} max-h-[90vh] overflow-y-auto`}
      >
        <div className="sticky top-0 bg-white rounded-t-3xl border-b px-6 py-4 flex items-center justify-between z-10">
          <h3 className="text-lg font-bold text-[#240702]">{title}</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-gray-100 transition"
          >
            <X size={20} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

// ── DataTable ──
export function DataTable<T>({
  data,
  columns,
  emptyMessage = 'No records found',
  onRowClick,
}: {
  data: T[];
  columns: { key: string; label: string; render?: (item: T) => ReactNode }[];
  emptyMessage?: string;
  onRowClick?: (item: T) => void;
}) {
  if (data.length === 0) {
    return (
      <div className="text-center py-12 text-gray-400">
        <PawPrint size={40} className="mx-auto mb-3 opacity-30" />
        <p className="text-sm">{emptyMessage}</p>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-gray-200">
            {columns.map((col) => (
              <th
                key={col.key}
                className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider py-3 px-4"
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((item, i) => (
            <tr
              key={i}
              onClick={() => onRowClick?.(item)}
              className={`border-b border-gray-100 last:border-0 transition ${
                onRowClick ? 'cursor-pointer hover:bg-gray-50' : ''
              }`}
            >
              {columns.map((col) => (
                <td key={col.key} className="py-3 px-4 text-sm">
                  {col.render
                    ? col.render(item)
                    : String((item as Record<string, unknown>)[col.key] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── StarRating ──
export function StarRating({
  rating,
  onChange,
  size = 20,
}: {
  rating: number;
  onChange?: (r: number) => void;
  size?: number;
}) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          onClick={() => onChange?.(i)}
          disabled={!onChange}
          className={`transition ${
            onChange ? 'cursor-pointer hover:scale-110' : 'cursor-default'
          }`}
        >
          <Star
            size={size}
            className={
              i <= rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'
            }
          />
        </button>
      ))}
    </div>
  );
}

// ── EmptyState ──
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="text-center py-14 px-4 bg-white rounded-3xl border border-gray-100">
      <div className="mx-auto mb-3 text-gray-300 flex justify-center">
        {icon}
      </div>
      <h3 className="text-lg font-bold text-gray-800 mb-1">{title}</h3>
      <p className="text-sm text-gray-500 mb-5 max-w-sm mx-auto">
        {description}
      </p>
      {action}
    </div>
  );
}

// ── FormInput ──
export function FormInput({
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  required,
  error,
  options,
  rows,
}: {
  label: string;
  type?: string;
  value: string | number;
  onChange: (val: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
  options?: { value: string; label: string }[];
  rows?: number;
}) {
  const baseClass =
    'w-full px-4 py-2.5 rounded-xl border text-sm transition focus:ring-2 focus:ring-[#F26419]/30 focus:border-[#F26419] outline-none bg-white';
  const errorClass = error ? 'border-red-300' : 'border-gray-200';

  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-gray-700">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {type === 'select' && options ? (
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${baseClass} ${errorClass}`}
        >
          <option value="">Select...</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : type === 'textarea' ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={rows || 3}
          className={`${baseClass} ${errorClass} resize-none`}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          className={`${baseClass} ${errorClass}`}
        />
      )}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
