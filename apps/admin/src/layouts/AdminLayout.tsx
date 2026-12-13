import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Bell,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  FolderOpen,
  Globe,
  HeartHandshake,
  HelpCircle,
  LayoutDashboard,
  LayoutTemplate,
  ListChecks,
  LogOut,
  Map,
  MapPin,
  Megaphone,
  Menu as MenuIcon,
  MessageSquare,
  Navigation,
  PlusCircle,
  Search,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest, authApi } from '../services/adminApi';
import { useAuthStore } from '../stores/useAuthStore';

interface NavGroup {
  label: string;
  items: Array<{
    to: string;
    label: string;
    Icon: typeof LayoutDashboard;
    permission?: string;
    anyPermissions?: string[];
    exact?: boolean;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', Icon: LayoutDashboard, exact: true },
    ],
  },
  {
    label: 'Ijtema Management',
    items: [
      { to: '/events', label: 'All Ijtema', Icon: ListChecks, exact: true },
      { to: '/events/new', label: 'Add Ijtema', Icon: PlusCircle, permission: 'events:create' },
      { to: '/events/upcoming', label: 'Upcoming', Icon: CalendarClock },
      { to: '/events/ongoing', label: 'Ongoing', Icon: Clock },
      { to: '/events/completed', label: 'Completed', Icon: CheckCircle2 },
      { to: '/events/drafts', label: 'Drafts', Icon: FileText },
      { to: '/events/pending', label: 'Pending Approvals', Icon: ShieldCheck },
      { to: '/programmes', label: 'Programme Management', Icon: CalendarClock },
    ],
  },
  {
    label: 'Geography & Venues',
    items: [
      { to: '/states', label: 'States', Icon: Map },
      { to: '/districts', label: 'Districts', Icon: MapPin },
      { to: '/cities', label: 'Cities', Icon: Building2 },
      { to: '/venues', label: 'Venues', Icon: Navigation },
    ],
  },
  {
    label: 'Content & CMS',
    items: [
      { to: '/announcements', label: 'Announcements', Icon: Megaphone, permission: 'announcements:manage' },
      { to: '/media', label: 'Gallery & Media Library', Icon: FolderOpen, permission: 'media:manage' },
      { to: '/documents', label: 'Documents', Icon: FileText, permission: 'media:manage' },
      { to: '/pages', label: 'Pages', Icon: FileText, permission: 'cms:manage' },
      { to: '/homepage-builder', label: 'Homepage Builder', Icon: LayoutTemplate, permission: 'cms:manage' },
      { to: '/menus', label: 'Navigation Menus', Icon: Globe, permission: 'cms:manage' },
      { to: '/blogs', label: 'Blog Articles', Icon: FileText, permission: 'cms:manage' },
      { to: '/faqs', label: 'FAQs', Icon: HelpCircle, permission: 'cms:manage' },
    ],
  },
  {
    label: 'Communication & Access',
    items: [
      { to: '/enquiries', label: 'Contact Enquiries', Icon: MessageSquare, permission: 'enquiries:manage' },
      { to: '/volunteers', label: 'Volunteers', Icon: HeartHandshake, anyPermissions: ['users:manage', 'enquiries:manage'] },
      { to: '/users', label: 'Users', Icon: Users, permission: 'users:manage' },
      { to: '/roles', label: 'Roles and Permissions', Icon: ShieldCheck, permission: 'roles:manage' },
      { to: '/activity-logs', label: 'Activity Logs', Icon: Activity, permission: 'logs:view' },
      { to: '/settings', label: 'Website Settings', Icon: Settings, permission: 'settings:manage' },
    ],
  },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, clearSession } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const mobileBtnRef = useRef<HTMLButtonElement>(null);

  const notificationsQuery = useQuery({
    queryKey: ['admin-notifications'],
    queryFn: () =>
      apiRequest<
        Array<{
          _id: string;
          title: string;
          message: string;
          isRead: boolean;
          link?: string;
          createdAt: string;
        }>
      >('/admin/notifications'),
    refetchInterval: 45_000,
  });

  const markReadMutation = useMutation({
    mutationFn: () => apiRequest('/admin/notifications/read-all', { method: 'POST' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-notifications'] }),
  });

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (notifOpen) setNotifOpen(false);
        if (mobileOpen) {
          setMobileOpen(false);
          mobileBtnRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [notifOpen, mobileOpen]);

  const canSee = (perm?: string, anyPerms?: string[]) => {
    if (!user) return true;
    if (user.role.slug === 'super_admin') return true;
    if (anyPerms && anyPerms.length > 0) {
      return anyPerms.some((p) => user.role.permissions.includes(p));
    }
    if (!perm) return true;
    return user.role.permissions.includes(perm);
  };

  const notifications = notificationsQuery.data?.data ?? [];
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const breadcrumbs = location.pathname
    .split('/')
    .filter(Boolean)
    .map((seg) => seg.replace(/-/g, ' '));

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore network errors on logout
    }
    clearSession();
    navigate('/login');
  };

  const handleLogoutAll = async () => {
    try {
      await authApi.logoutAll();
    } catch {
      // Ignore network errors on logout
    }
    clearSession();
    navigate('/login');
  };

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    navigate(q ? `/events?q=${encodeURIComponent(q)}` : '/events');
  };

  const renderNavContent = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3.5">
        <Link to="/" className="flex items-center gap-2 overflow-hidden">
          {isCollapsed ? (
            <img
              src="/images/logo-mark.png"
              alt="Ijtema India Admin"
              width={192}
              height={192}
              className="h-9 w-9 shrink-0 object-contain"
            />
          ) : (
            <picture className="flex items-center">
              <source srcSet="/images/logo-light.webp" type="image/webp" />
              <img
                src="/images/logo-light.png"
                alt="Ijtema India Admin"
                width={1020}
                height={379}
                className="h-9 w-auto object-contain"
              />
            </picture>
          )}
        </Link>
        <button
          type="button"
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={() => setCollapsed((c) => !c)}
          className="hidden min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#E2E8F0] text-[#475569] hover:text-[#111827] lg:inline-flex"
        >
          {isCollapsed ? (
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      <nav aria-label="Admin sidebar" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((i) =>
            canSee(i.permission, i.anyPermissions),
          );
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.label}>
              {!isCollapsed && (
                <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  {group.label}
                </p>
              )}
              <ul className="space-y-1">
                {visibleItems.map(({ to, label, Icon, exact }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      end={exact}
                      title={isCollapsed ? label : undefined}
                      aria-label={label}
                      className={({ isActive }) =>
                        `flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors ${
                          isActive
                            ? 'border-l-4 border-l-[#064E3B] bg-[#E8F5EC] text-[#064E3B]'
                            : 'text-[#475569] hover:bg-[#F8FAF9] hover:text-[#111827]'
                        } ${isCollapsed ? 'justify-center px-2' : ''}`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {!isCollapsed && <span className="truncate">{label}</span>}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAF9] text-[#111827]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[#E2E8F0] bg-white transition-all lg:block ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {renderNavContent(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-end border-b border-[#E2E8F0] p-2">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation drawer"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#475569]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {renderNavContent(false)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              ref={mobileBtnRef}
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-3 text-sm font-semibold lg:hidden"
            >
              <MenuIcon className="h-4 w-4" aria-hidden="true" />
              <span>Menu</span>
            </button>

            <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-xs font-medium text-[#475569] sm:flex">
              <Link to="/" className="font-semibold text-[#064E3B] hover:underline">
                Admin
              </Link>
              {breadcrumbs.map((b, i) => (
                <span key={i} className="flex items-center gap-1.5 capitalize">
                  <span>/</span>
                  <span className={i === breadcrumbs.length - 1 ? 'font-semibold text-[#111827]' : ''}>
                    {b}
                  </span>
                </span>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <form onSubmit={handleGlobalSearch} className="hidden md:block">
              <label htmlFor="admin-global-search" className="sr-only">
                Search Ijtema events
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
                <input
                  id="admin-global-search"
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search events..."
                  className="min-h-[40px] w-56 rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] pl-9 pr-3 text-sm"
                />
              </div>
            </form>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((o) => !o)}
                className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-white hover:border-[#064E3B]"
              >
                <Bell className="h-4 w-4 text-[#111827]" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-lg">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                    <span className="text-sm font-bold">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => markReadMutation.mutate()}
                        className="text-xs font-semibold text-[#064E3B] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#475569]">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n._id}
                          className={`rounded-xl border p-2.5 text-xs ${
                            n.isRead ? 'border-[#E2E8F0] bg-white' : 'border-[#047857]/30 bg-[#E8F5EC]'
                          }`}
                        >
                          <p className="font-semibold text-[#111827]">{n.title}</p>
                          <p className="mt-0.5 text-[#475569]">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User & Logout */}
            <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 py-1.5">
              <div className="hidden text-right sm:block">
                <p className="text-xs font-bold text-[#111827]">{user?.name}</p>
                <p className="text-[11px] text-[#475569]">{user?.role.name}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleLogoutAll()}
                title="Sign out of all active devices"
                aria-label="Sign out all devices"
                className="hidden min-h-[36px] items-center rounded-lg px-2 text-xs font-semibold text-[#475569] hover:bg-white sm:inline-flex"
              >
                All devices
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                aria-label="Sign out"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#B91C1C] hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
