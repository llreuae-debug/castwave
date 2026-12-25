'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  CreditCard,
  Film,
  Globe,
  HelpCircle,
  Home,
  KeyRound,
  Layers,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PlaySquare,
  Plus,
  PlusCircle,
  Radio,
  Settings,
  Share2,
  Shield,
  Sparkles,
  Sun,
  Tv,
  Users,
  Video,
  X,
  Lock,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { CastwaveLogo } from './castwave-logo';
import { useTheme } from './theme-provider';
import { signOutAction } from '@/server/actions/auth';
import {
  listNotificationsAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
  type NotificationDTO,
} from '@/server/actions/notifications';
import { UpgradeModal } from './upgrade-modal';

interface AppShellProps {
  userEmail: string;
  userName: string | null;
  userAvatar?: string | null;
  planCode: string;
  has24x7?: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: Home },
  { href: '/create', label: 'Create Stream', icon: PlusCircle },
  { href: '/studio', label: 'Instant Studio', icon: Video },
  { href: '/streams', label: 'My Streams', icon: Tv },
  { href: '/content', label: 'My Videos', icon: Film },
  { href: '/chat', label: 'Live Chat', icon: MessageSquare },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
];

const PUBLISH_ITEMS = [
  { href: '/videos', label: 'Videos', icon: Clapperboard },
  { href: '/collections', label: 'Collections', icon: Layers },
  { href: '/watch-pages', label: 'Watch Pages', icon: Radio },
];

const DEST_ITEMS = [
  { href: '/destinations', label: 'Social Platforms', icon: Share2 },
  { href: '/websites', label: 'Custom Websites', icon: Globe },
  { href: '/players', label: 'Stream Players', icon: PlaySquare },
];

const MGMT_ITEMS = [
  { href: '/team', label: 'Team Management', icon: Users },
  { href: '/stream-keys', label: 'Stream Keys', icon: KeyRound },
  { href: '/billing', label: 'Billing & Plan', icon: CreditCard },
  { href: '/profile', label: 'Settings', icon: Settings },
  { href: '/admin', label: 'Admin Panel', icon: Shield },
];

export function AppShell({
  userEmail,
  userName,
  userAvatar,
  planCode,
  has24x7 = false,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationDTO[]>([]);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  useEffect(() => {
    void listNotificationsAction()
      .then(setNotifications)
      .catch(() => {});
  }, []);

  const unreadCount = notifications.filter((n) => !n.readAt).length;
  const initials = (userName || userEmail).slice(0, 2).toUpperCase();

  const renderNavLink = (
    item: { href: string; label: string; icon: React.ElementType },
    compact = false
  ) => {
    const Icon = item.icon;
    const active =
      item.href === '/'
        ? pathname === '/'
        : pathname === item.href || pathname.startsWith(`${item.href}/`);
    return (
      <Link
        key={item.href}
        href={item.href}
        title={compact ? item.label : undefined}
        onClick={() => setDrawerOpen(false)}
        className={cn(
          'relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
          compact && 'justify-center px-2',
          active
            ? 'bg-white/[0.1] text-copper-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
            : 'text-muted-foreground hover:bg-white/[0.06] hover:text-foreground'
        )}
      >
        {active && (
          <span
            className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full"
            style={{ background: 'var(--copper-grad)' }}
            aria-hidden="true"
          />
        )}
        <Icon className="h-4 w-4 shrink-0 text-copper-300" strokeWidth={1.6} />
        {!compact && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  const renderSidebarContent = (compact = false) => (
    <div className="flex h-full flex-col justify-between overflow-y-auto p-3.5">
      <div className="space-y-5">
        <div className={cn('flex items-center pt-1', compact ? 'justify-center' : 'justify-between px-2')}>
          <Link href="/">
            <CastwaveLogo size={compact ? 26 : 30} showWordmark={!compact} />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden rounded-lg border border-border bg-white/[0.05] p-1 text-copper-300 transition hover:bg-white/[0.1] lg:inline-flex"
          >
            {compact ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </button>
        </div>

        <nav className="space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => renderNavLink(item, compact))}
        </nav>

        <div>
          {!compact && (
            <p className="heading-display mb-2 px-3 text-[10px] tracking-[0.16em]">Publish</p>
          )}
          <nav className="space-y-1" aria-label="Publish">
            {PUBLISH_ITEMS.map((item) => renderNavLink(item, compact))}
          </nav>
        </div>

        <div>
          {!compact && (
            <p className="heading-display mb-2 px-3 text-[10px] tracking-[0.16em]">Destinations</p>
          )}
          <nav className="space-y-1" aria-label="Destinations">
            {DEST_ITEMS.map((item) => renderNavLink(item, compact))}
          </nav>
        </div>

        <div>
          {!compact && (
            <p className="heading-display mb-2 px-3 text-[10px] tracking-[0.16em]">Management</p>
          )}
          <nav className="space-y-1" aria-label="Management">
            {MGMT_ITEMS.map((item) => renderNavLink(item, compact))}
          </nav>
        </div>
      </div>

      <div className="space-y-2.5 border-t border-border pt-4">
        <Link
          href="/help"
          title={compact ? 'Help' : undefined}
          onClick={() => setDrawerOpen(false)}
          className={cn(
            'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-white/[0.06] hover:text-foreground',
            compact && 'justify-center px-2'
          )}
        >
          <HelpCircle className="h-4 w-4 shrink-0 text-copper-300" strokeWidth={1.6} />
          {!compact && <span>Help</span>}
        </Link>
        {!compact && (
          <div className="glass glass--copper rounded-2xl px-3.5 py-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium capitalize text-foreground">{planCode} Plan</span>
              <Link href="/billing" className="font-semibold text-copper-300 hover:text-copper-100">
                Upgrade ›
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-cream focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-ink"
      >
        Skip to main content
      </a>
      {/* Desktop collapsible glass sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-border bg-white/[0.04] backdrop-blur-xl transition-all duration-200 lg:block',
          sidebarCollapsed ? 'w-20' : 'w-64'
        )}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-68 border-r border-border bg-card/95 backdrop-blur-xl shadow-2xl">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-3 rounded-full p-1.5 text-copper-300 hover:bg-muted"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" strokeWidth={1.5} />
            </button>
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-bg-deep/70 px-4 backdrop-blur-xl lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-full p-2 text-copper-300 hover:bg-muted lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" strokeWidth={1.5} />
            </button>
            <Link href="/" className="lg:hidden">
              <CastwaveLogo size={26} />
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* S04 Create pill (brushed copper) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setCreateOpen((v) => !v);
                  setAvatarOpen(false);
                  setNotifOpen(false);
                }}
                className="metal copper-pill inline-flex items-center gap-1.5 px-4 py-1.5 text-xs sm:text-sm"
              >
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                <span>Create</span>
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>

              {createOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-border bg-card p-2 shadow-2xl">
                  <Link
                    href="/streams/new"
                    onClick={() => setCreateOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-muted"
                  >
                    <Film className="h-4 w-4 text-copper-300" strokeWidth={1.5} />
                    <div>
                      <p className="font-medium">Pre-recorded Stream</p>
                      <p className="text-xs text-muted-foreground">Schedule a video</p>
                    </div>
                  </Link>
                  <Link
                    href="/studio"
                    onClick={() => setCreateOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-muted"
                  >
                    <Video className="h-4 w-4 text-copper-300" strokeWidth={1.5} />
                    <div>
                      <p className="font-medium">Studio Livestream</p>
                      <p className="text-xs text-muted-foreground">Go live from browser</p>
                    </div>
                  </Link>
                  <Link
                    href="/stream-keys"
                    onClick={() => setCreateOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-muted"
                  >
                    <KeyRound className="h-4 w-4 text-copper-300" strokeWidth={1.5} />
                    <div>
                      <p className="font-medium">Encoder Streaming</p>
                      <p className="text-xs text-muted-foreground">OBS / RTMP ingest</p>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateOpen(false);
                      if (!has24x7) setUpgradeOpen(true);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm hover:bg-muted"
                  >
                    <div className="flex items-center gap-3">
                      <Sparkles className="h-4 w-4 text-copper-300" strokeWidth={1.5} />
                      <div>
                        <p className="font-medium">24/7 Stream</p>
                        <p className="text-xs text-muted-foreground">Continuous loop</p>
                      </div>
                    </div>
                    {!has24x7 && <Lock className="h-3.5 w-3.5 text-copper-300/70" />}
                  </button>
                </div>
              )}
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-full border border-border bg-card/80 p-2 text-copper-300 hover:bg-muted"
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>

            {/* Notifications bell (S34) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setCreateOpen(false);
                  setAvatarOpen(false);
                  void listNotificationsAction()
                    .then(setNotifications)
                    .catch(() => {});
                }}
                className="relative rounded-full border border-border bg-card/80 p-2 text-copper-300 hover:bg-muted"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" strokeWidth={1.5} />
                {unreadCount > 0 && (
                  <span
                    data-testid="notif-unread-dot"
                    className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-destructive"
                  />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-border bg-card p-3 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <p className="heading-display text-xs">Notifications</p>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={async () => {
                          await markAllNotificationsReadAction();
                          setNotifications((prev) =>
                            prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() }))
                          );
                        }}
                        className="text-xs text-copper-300 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      You are all caught up. Stream alerts will appear here.
                    </p>
                  ) : (
                    <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
                      {notifications.map((n) => {
                        const title =
                          typeof n.data.title === 'string'
                            ? n.data.title
                            : n.kind === 'destination_expired'
                              ? `Reconnect ${String(n.data.displayName ?? 'destination')}`
                              : n.kind.replace('_', ' ');
                        const body =
                          typeof n.data.message === 'string'
                            ? n.data.message
                            : typeof n.data.reason === 'string'
                              ? n.data.reason
                              : '';
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={async () => {
                              if (!n.readAt) {
                                await markNotificationReadAction(n.id);
                                setNotifications((prev) =>
                                  prev.map((x) =>
                                    x.id === n.id
                                      ? { ...x, readAt: new Date().toISOString() }
                                      : x
                                  )
                                );
                              }
                            }}
                            className={`w-full rounded-xl p-2.5 text-left text-xs transition hover:bg-muted ${
                              n.readAt ? 'opacity-70' : 'bg-bg-deep/60'
                            }`}
                          >
                            <p className="font-semibold text-foreground">{title}</p>
                            {body && <p className="mt-0.5 text-muted-foreground">{body}</p>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Avatar menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAvatarOpen((v) => !v);
                  setCreateOpen(false);
                  setNotifOpen(false);
                }}
                className="metal flex h-9 w-9 items-center justify-center overflow-hidden rounded-full text-xs font-semibold text-ink"
                aria-label="Account menu"
              >
                {userAvatar ? (
                  <img
                    src={userAvatar}
                    alt={userName || userEmail}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  initials
                )}
              </button>
              {avatarOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-border bg-card p-1.5 shadow-2xl">
                  <div className="border-b border-border px-3 py-2">
                    <p className="truncate text-sm font-medium">{userName || 'Creator'}</p>
                    <p className="truncate text-xs text-muted-foreground">{userEmail}</p>
                  </div>
                  <Link
                    href="/profile"
                    onClick={() => setAvatarOpen(false)}
                    className="block rounded-xl px-3 py-2 text-sm hover:bg-muted"
                  >
                    Profile
                  </Link>
                  <Link
                    href="/billing"
                    onClick={() => setAvatarOpen(false)}
                    className="block rounded-xl px-3 py-2 text-sm hover:bg-muted"
                  >
                    Billing &amp; Plans
                  </Link>
                  <Link
                    href="/design"
                    onClick={() => setAvatarOpen(false)}
                    className="block rounded-xl px-3 py-2 text-sm hover:bg-muted"
                  >
                    Design System
                  </Link>
                  <form action={signOutAction}>
                    <button
                      type="submit"
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-destructive hover:bg-muted"
                    >
                      <LogOut className="h-4 w-4" strokeWidth={1.5} />
                      <span>Sign out</span>
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 sm:px-6 lg:pb-10"
        >
          {children}
        </main>

        {/* Mobile Bottom Tab Bar (matches reference's bottom row) */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-border bg-bg-deep/95 px-2 py-2 backdrop-blur-md lg:hidden"
        >
          <Link
            href="/"
            className="flex flex-col items-center gap-0.5 text-[10px] text-copper-300"
          >
            <Home className="h-5 w-5" strokeWidth={1.5} />
            <span>Home</span>
          </Link>
          <Link
            href="/streams"
            className="flex flex-col items-center gap-0.5 text-[10px] text-copper-300"
          >
            <Tv className="h-5 w-5" strokeWidth={1.5} />
            <span>Streams</span>
          </Link>
          <Link
            href="/streams/new"
            aria-label="Create stream"
            className="metal -mt-5 flex h-12 w-12 items-center justify-center rounded-full text-ink shadow-xl"
          >
            <Plus className="h-5 w-5" strokeWidth={1.75} />
          </Link>
          <Link
            href="/content"
            className="flex flex-col items-center gap-0.5 text-[10px] text-copper-300"
          >
            <Film className="h-5 w-5" strokeWidth={1.5} />
            <span>Content</span>
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex flex-col items-center gap-0.5 text-[10px] text-copper-300"
          >
            <Menu className="h-5 w-5" strokeWidth={1.5} />
            <span>More</span>
          </button>
        </nav>
      </div>

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        title="24/7 Continuous Streaming"
        message="24/7 looping streams require the Enterprise plan or the 24/7 Stream add-on."
        requiredPlan="enterprise"
      />
    </div>
  );
}
