import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarClock,
  Captions,
  CreditCard,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic2,
  Moon,
  Music,
  Palette,
  Radio,
  Scissors,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  Video,
  X,
  Layers,
  Crop,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/create', label: 'Create Clips', icon: Sparkles },
  { to: '/dashboard/projects', label: 'My Projects', icon: FolderKanban },
  { to: '/dashboard/editor', label: 'Video Editor', icon: Video },
  { to: '/dashboard/transcription', label: 'Transcription', icon: Mic2 },
  { to: '/dashboard/captions', label: 'Captions', icon: Captions },
  { to: '/dashboard/reframe', label: 'Reframe', icon: Crop },
  { to: '/dashboard/reactions', label: 'Reactions', icon: Radio },
  { to: '/dashboard/supercuts', label: 'Supercuts', icon: Layers },
  { to: '/dashboard/music', label: 'Music Library', icon: Music },
  { to: '/dashboard/brand-kit', label: 'Brand Kit', icon: Palette },
  { to: '/dashboard/social', label: 'Social Accounts', icon: Share2 },
  { to: '/dashboard/scheduled', label: 'Scheduled Posts', icon: CalendarClock },
  { to: '/dashboard/billing', label: 'Credits & Billing', icon: CreditCard },
  { to: '/dashboard/settings', label: 'Settings', icon: Settings },
  { to: '/dashboard/help', label: 'Help Center', icon: HelpCircle },
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const SidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-4 border-b border-line">
        <Link to="/" onClick={() => setMobileOpen(false)}><BrandLogo size="sm" /></Link>
        <button className="lg:hidden text-ink-muted" onClick={() => setMobileOpen(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                isActive
                  ? 'bg-brand-500/15 text-brand-400'
                  : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
        {user?.is_admin && (
          <NavLink
            to="/admin"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `mt-3 flex items-center gap-3 rounded-xl border border-amber-500/30 px-3 py-2 text-sm font-medium transition ${
                isActive ? 'bg-amber-500/20 text-amber-400' : 'text-amber-400/90 hover:bg-amber-500/10'
              }`
            }
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Admin Panel</span>
          </NavLink>
        )}
      </nav>
      <div className="border-t border-line p-3">
        <div className="flex items-center gap-3 rounded-xl bg-surface-muted px-3 py-2.5">
          <div className="h-8 w-8 rounded-full bg-brand-500/20 text-brand-400 flex items-center justify-center text-xs font-bold uppercase">
            {(user?.profile?.full_name || user?.email || 'U').slice(0, 2)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold">{user?.profile?.full_name || user?.email}</div>
            <div className="truncate text-[11px] text-ink-subtle capitalize">{user?.plan || 'free'} plan</div>
          </div>
          <button onClick={handleLogout} title="Logout" className="text-ink-subtle hover:text-rose-400 transition">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-surface text-ink overflow-hidden">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-line bg-surface-elevated">
        {SidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] border-r border-line bg-surface-elevated z-10">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-line bg-surface-elevated/80 px-4 sm:px-6 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden rounded-lg p-1.5 hover:bg-surface-muted">
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/dashboard/create" className="btn-primary py-2 px-4 text-xs">
              <Scissors className="h-3.5 w-3.5" /> Quick Create
            </Link>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              to="/dashboard/billing"
              className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1 text-xs font-semibold text-brand-400"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {user?.credits ?? 0} credits
            </Link>
            <button onClick={toggleTheme} aria-label="Toggle theme" className="rounded-xl border border-line p-2 text-ink-muted hover:text-ink">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link to="/dashboard/settings" className="rounded-xl border border-line p-2 text-ink-muted hover:text-ink">
              <Bell className="h-4 w-4" />
            </Link>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
