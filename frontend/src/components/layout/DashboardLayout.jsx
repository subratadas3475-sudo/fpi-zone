'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { fetchApi } from '@/lib/api';
import { getRedirectPathForRole } from '@/lib/auth';
import {
  ChevronDownIcon,
  ChevronRightIcon,
  CloseIcon,
  CollapseIcon,
  ExpandIcon,
  InstituteLogo,
  LogoutIcon,
  MenuIcon,
  ProfileIcon,
} from '@/components/icons/Icons';

const DashboardUserContext = createContext(null);

export function useDashboardUser() {
  return useContext(DashboardUserContext);
}

const ROLE_THEMES = {
  admin: {
    sidebarBg: 'bg-admin',
    activeItemBg: 'bg-admin-secondary text-white',
    mutedText: 'text-blue-200/80',
    footerBtn: 'text-blue-100 hover:bg-white/10 hover:text-white',
    titleText: 'text-admin',
    avatarBg: 'bg-admin text-white',
    badgeClasses: 'bg-admin-soft text-admin',
    spinnerTop: 'border-t-admin',
    breadcrumbActive: 'text-admin',
    breadcrumbHover: 'hover:text-admin',
    retryBtn: 'bg-admin hover:bg-admin-secondary',
    logoBg: '#1E3A8A',
    logoAccent: '#93C5FD',
    footerLabel: 'Admin Management Portal',
  },
  teacher: {
    sidebarBg: 'bg-teacher',
    activeItemBg: 'bg-teacher-secondary text-white',
    mutedText: 'text-emerald-200/80',
    footerBtn: 'text-emerald-100 hover:bg-white/10 hover:text-white',
    titleText: 'text-teacher',
    avatarBg: 'bg-teacher text-white',
    badgeClasses: 'bg-teacher-soft text-teacher',
    spinnerTop: 'border-t-teacher',
    breadcrumbActive: 'text-teacher',
    breadcrumbHover: 'hover:text-teacher',
    retryBtn: 'bg-teacher hover:bg-teacher-secondary',
    logoBg: '#166534',
    logoAccent: '#86EFAC',
    footerLabel: 'Teacher Academic Portal',
  },
  student: {
    sidebarBg: 'bg-student',
    activeItemBg: 'bg-student-secondary text-white',
    mutedText: 'text-orange-100/90',
    footerBtn: 'text-orange-50 hover:bg-white/15 hover:text-white',
    titleText: 'text-student',
    avatarBg: 'bg-student text-white',
    badgeClasses: 'bg-student-soft text-student-dark',
    spinnerTop: 'border-t-student',
    breadcrumbActive: 'text-student',
    breadcrumbHover: 'hover:text-student',
    retryBtn: 'bg-student hover:bg-student-secondary',
    logoBg: '#F97316',
    logoAccent: '#FFEDD5',
    footerLabel: 'Student Academic Portal',
  },
};

function getInitials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'U'
  );
}

function buildBreadcrumbs(pathname, labelMap = {}) {
  const segments = pathname.split('/').filter(Boolean);
  return segments.map((segment, index) => {
    const href = `/${segments.slice(0, index + 1).join('/')}`;
    const label =
      labelMap[segment] ||
      segment
        .split('-')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
    return { segment, href, label, isLast: index === segments.length - 1 };
  });
}

export default function DashboardLayout({
  requiredRole = 'admin',
  portalTitle = 'Admin Portal',
  navItems = [],
  breadcrumbLabels = {},
  profileHref = '/admin/profile',
  homeHref = '/admin/dashboard',
  children,
}) {
  const pathname = usePathname();
  const router = useRouter();
  const theme = ROLE_THEMES[requiredRole] || ROLE_THEMES.admin;

  const [user, setUser] = useState(null);
  const [authStatus, setAuthStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const dropdownRef = useRef(null);

  useEffect(() => {
    let active = true;

    async function verifySession() {
      try {
        const data = await fetchApi('/auth/me', { cache: 'no-store' });
        if (!active) return;

        const currentUser = data?.user;
        if (!currentUser) {
          router.replace(`/login?next=${encodeURIComponent(pathname)}`);
          return;
        }

        if (currentUser.role !== requiredRole) {
          router.replace(
            currentUser.redirectPath || getRedirectPathForRole(currentUser.role)
          );
          return;
        }

        setUser(currentUser);
        setAuthStatus('authorized');
      } catch (error) {
        if (!active) return;

        if (error?.status === 401 || error?.status === 403) {
          router.replace(`/login?next=${encodeURIComponent(pathname)}`);
          return;
        }

        setErrorMessage(
          error?.message || 'Unable to verify your session right now.'
        );
        setAuthStatus('error');
      }
    }

    verifySession();
    return () => {
      active = false;
    };
    // Verify once on mount for the layout segment
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requiredRole, router]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    function handleEscape(event) {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    }
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!profileOpen) return undefined;

    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') setProfileOpen(false);
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileOpen]);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await fetchApi('/auth/logout', { method: 'POST' });
    } catch {
      // Redirect even if the logout request fails
    } finally {
      router.replace('/login');
      router.refresh();
    }
  }

  if (authStatus === 'loading') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
        <div
          className={`h-9 w-9 animate-spin rounded-full border-4 border-slate-200 ${theme.spinnerTop}`}
        />
        <p className="mt-4 text-sm font-medium text-slate-600">
          Loading {portalTitle}...
        </p>
      </div>
    );
  }

  if (authStatus === 'error') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-slate-900">
            Session Verification Failed
          </h1>
          <p className="mt-2 text-sm text-red-700">{errorMessage}</p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className={`rounded-lg px-4 py-2 text-sm font-medium text-white ${theme.retryBtn}`}
            >
              Retry
            </button>
            <Link
              href="/login"
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Go to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const breadcrumbs = buildBreadcrumbs(pathname, breadcrumbLabels);
  const initials = getInitials(user?.name);

  function renderNavLinks({ collapsed = false }) {
    return (
      <nav
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
        aria-label="Sidebar navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href !== homeHref && pathname.startsWith(`${item.href}/`));

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              title={collapsed ? item.label : undefined}
              className={`group flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-white/40 ${
                collapsed ? 'justify-center' : 'gap-3'
              } ${
                isActive
                  ? `${theme.activeItemBg} shadow-xs`
                  : 'text-white/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon
                className={`h-5 w-5 shrink-0 ${
                  isActive
                    ? 'text-white'
                    : 'text-white/70 group-hover:text-white'
                }`}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <DashboardUserContext.Provider value={user}>
      <div className="flex min-h-screen bg-[#F8FAFC] text-slate-900">
        {/* Mobile Sidebar Backdrop */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[1px] lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Mobile Drawer Sidebar */}
        <aside
          id="mobile-sidebar"
          aria-label={`${portalTitle} mobile navigation`}
          className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col ${theme.sidebarBg} text-white shadow-xl transition-transform duration-200 lg:hidden ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
            <Link href={homeHref} className="flex items-center gap-3">
              <InstituteLogo
                className="h-9 w-9 shrink-0"
                bgColor={theme.logoBg}
                accentColor={theme.logoAccent}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold leading-tight text-white">
                  Feni Govt. Polytechnic
                </p>
                <p className={`truncate text-[11px] ${theme.mutedText}`}>
                  {portalTitle}
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close sidebar"
              className={`rounded-lg p-1.5 ${theme.footerBtn}`}
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>

          {renderNavLinks({ collapsed: false })}

          <div className="border-t border-white/10 p-3">
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition disabled:opacity-60 ${theme.footerBtn}`}
            >
              <LogoutIcon className="h-5 w-5 shrink-0" />
              <span>{isLoggingOut ? 'Signing out...' : 'Logout'}</span>
            </button>
          </div>
        </aside>

        {/* Desktop Collapsible Sidebar */}
        <aside
          className={`sticky top-0 hidden h-screen shrink-0 flex-col ${theme.sidebarBg} text-white transition-[width] duration-200 lg:flex ${
            sidebarCollapsed ? 'w-[76px]' : 'w-64'
          }`}
        >
          <div
            className={`flex h-16 items-center border-b border-white/10 px-4 ${
              sidebarCollapsed ? 'justify-center' : 'gap-3'
            }`}
          >
            <Link
              href={homeHref}
              className={`flex items-center ${sidebarCollapsed ? '' : 'min-w-0 gap-3'}`}
            >
              <InstituteLogo
                className="h-9 w-9 shrink-0"
                bgColor={theme.logoBg}
                accentColor={theme.logoAccent}
              />
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold leading-tight text-white">
                    Feni Govt. Polytechnic
                  </p>
                  <p className={`truncate text-[11px] ${theme.mutedText}`}>
                    {portalTitle}
                  </p>
                </div>
              )}
            </Link>
          </div>

          {renderNavLinks({ collapsed: sidebarCollapsed })}

          <div className="border-t border-white/10 p-3">
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              title={sidebarCollapsed ? 'Logout' : undefined}
              className={`flex w-full items-center rounded-lg px-3 py-2.5 text-sm font-medium transition disabled:opacity-60 ${theme.footerBtn} ${
                sidebarCollapsed ? 'justify-center' : 'gap-3'
              }`}
            >
              <LogoutIcon className="h-5 w-5 shrink-0" />
              {!sidebarCollapsed && (
                <span>{isLoggingOut ? 'Signing out...' : 'Logout'}</span>
              )}
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Navbar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-sidebar"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-300 lg:hidden"
              >
                <MenuIcon className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => setSidebarCollapsed((prev) => !prev)}
                aria-label={
                  sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'
                }
                title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:inline-flex"
              >
                {sidebarCollapsed ? (
                  <ExpandIcon className="h-5 w-5" />
                ) : (
                  <CollapseIcon className="h-5 w-5" />
                )}
              </button>

              <div className="min-w-0">
                <p className={`truncate text-sm font-semibold ${theme.titleText}`}>
                  Feni Government Polytechnic Institute
                </p>
                <p className="hidden truncate text-xs text-slate-500 sm:block">
                  Student Management System · Bangladesh
                </p>
              </div>
            </div>

            {/* Profile Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left transition hover:border-slate-300 hover:bg-slate-50"
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${theme.avatarBg}`}
                >
                  {initials}
                </div>
                <div className="hidden min-w-0 sm:block">
                  <p className="max-w-[140px] truncate text-xs font-semibold text-slate-900">
                    {user?.name}
                  </p>
                  <p className="text-[11px] capitalize text-slate-500">
                    {user?.role}
                  </p>
                </div>
                <ChevronDownIcon className="hidden h-4 w-4 text-slate-400 sm:block" />
              </button>

              {profileOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
                >
                  <div className="border-b border-slate-100 bg-slate-50 px-4 py-3">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {user?.name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {user?.email}
                    </p>
                    <span
                      className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${theme.badgeClasses}`}
                    >
                      {user?.role} Account
                    </span>
                  </div>

                  <div className="p-1.5">
                    <Link
                      href={profileHref}
                      role="menuitem"
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      <ProfileIcon className="h-4 w-4 text-slate-500" />
                      My Profile
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      disabled={isLoggingOut}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                    >
                      <LogoutIcon className="h-4 w-4" />
                      {isLoggingOut ? 'Signing out...' : 'Logout'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </header>

          {/* Breadcrumbs */}
          <div className="border-b border-slate-200/80 bg-white px-4 py-2.5 sm:px-6">
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                {breadcrumbs.map((crumb, index) => (
                  <li key={crumb.href} className="inline-flex items-center gap-1.5">
                    {index > 0 && (
                      <ChevronRightIcon className="h-3.5 w-3.5 text-slate-400" />
                    )}
                    {crumb.isLast ? (
                      <span className={`font-semibold ${theme.breadcrumbActive}`}>
                        {crumb.label}
                      </span>
                    ) : (
                      <Link
                        href={index === 0 ? homeHref : crumb.href}
                        className={`transition ${theme.breadcrumbHover}`}
                      >
                        {crumb.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          </div>

          {/* Page Content */}
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>

          <footer className="border-t border-slate-200 bg-white px-4 py-3.5 text-center text-xs text-slate-500 sm:px-6">
            © {new Date().getFullYear()} Feni Government Polytechnic Institute,
            Bangladesh · {theme.footerLabel}
          </footer>
        </div>
      </div>
    </DashboardUserContext.Provider>
  );
}
