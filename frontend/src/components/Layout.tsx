import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Briefcase, LogOut, User as UserIcon, Menu, X, Home, Download, CalendarPlus, Plus, Search, ChevronsLeft, ChevronsRight, ExternalLink } from 'lucide-react';
import ThemeToggle from './ThemeToggle';
import { useState, useEffect, memo } from 'react';
import { usePrefetchDashboard } from '../hooks/usePrefetchDashboard';
import { useInterviewReminders } from '../hooks/useInterviewReminders';
import { NAV_ITEMS, isExternalNavItem } from '../lib/nav-config';
import { openGrowthHub } from '../lib/apps';
import { useInstallPrompt } from '../lib/pwa';
import { cn } from '@/lib/utils';
import api from '../lib/api';
import InterviewFormDialog from './InterviewFormDialog';
import CommandPalette, { OPEN_PALETTE_EVENT } from './CommandPalette';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

const COLLAPSE_KEY = 'sidebar-collapsed';

function Layout() {
    usePrefetchDashboard();
    useInterviewReminders();
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const { canInstall, install } = useInstallPrompt();
    const queryClient = useQueryClient();
    const [interviewOpen, setInterviewOpen] = useState(false);
    const [resetting, setResetting] = useState(false);
    const resetDemo = async () => {
        setResetting(true);
        try { await api.post('/auth/guest/reset'); await queryClient.invalidateQueries(); toast.success('Demo data reloaded'); }
        catch { toast.error('Could not reload demo data'); }
        finally { setResetting(false); }
    };
    const location = useLocation();
    const [avatarErrorFor, setAvatarErrorFor] = useState<string | null>(null);
    const avatarError = avatarErrorFor !== null && avatarErrorFor === (user?._id ?? '');
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [collapsed, setCollapsedState] = useState(() => {
        try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; }
    });
    const setCollapsed = (v: boolean) => {
        setCollapsedState(v);
        try { localStorage.setItem(COLLAPSE_KEY, v ? '1' : '0'); } catch { /* storage blocked */ }
    };

    // Keyboard shortcuts: N = new job, / = search the board (ignored while typing or when a dialog is open)
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            const el = e.target as HTMLElement | null;
            if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
            if (document.querySelector('[role="dialog"]')) return;
            if (e.key === 'n' || e.key === 'N') { e.preventDefault(); navigate('/dashboard/jobs/new'); }
            else if (e.key === '/') { e.preventDefault(); navigate('/dashboard/board?focus=search'); }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [navigate]);

    // Close the mobile drawer on route change (adjusting state while rendering) and on Escape
    const [drawerPath, setDrawerPath] = useState(location.pathname);
    if (drawerPath !== location.pathname) {
        setDrawerPath(location.pathname);
        setDrawerOpen(false);
    }
    useEffect(() => {
        if (!drawerOpen) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawerOpen(false); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [drawerOpen]);

    const mainItems = NAV_ITEMS.filter((i) => !isExternalNavItem(i));
    const isActive = (path: string) => {
        const p = location.pathname;
        if (path === '/dashboard') return p === '/dashboard';
        if (path === '/dashboard/board') return p.startsWith('/dashboard/board') || p.startsWith('/dashboard/jobs');
        return p.startsWith(path);
    };
    const pageTitle = location.pathname.startsWith('/dashboard/jobs') ? (location.pathname.endsWith('/new') ? 'Add job' : 'Edit job') : (NAV_ITEMS.find((i) => !isExternalNavItem(i) && isActive(i.path))?.label ?? 'Dashboard');

    const avatar = (size: number) => (user?.avatar && !avatarError
        ? <img src={user.avatar} alt="" style={{ width: size, height: size }} className="rounded-full object-cover" onError={() => setAvatarErrorFor(user._id)} />
        : <span style={{ width: size, height: size }} className="flex items-center justify-center rounded-full bg-slate-200 dark:bg-slate-700"><UserIcon className="h-4 w-4 text-slate-500 dark:text-slate-400" /></span>);

    // `slim` = icon-only desktop rail; the mobile drawer is always full width
    const sidebar = (slim: boolean, mobile = false) => (
        <div className="flex h-full flex-col">
          <div className={cn('flex h-16 shrink-0 items-center gap-2 border-b border-slate-200 px-4 dark:border-slate-800', slim && 'justify-center px-0')}>
            <Link to="/dashboard" className="flex items-center gap-2" aria-label="CareerFlow home">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600"><Briefcase className="h-4 w-4 text-white" /></span>
              {!slim && <span className="font-bold text-slate-900 dark:text-white">CareerFlow</span>}
            </Link>
          </div>

          {mobile && (          <div className="px-3 pt-3">
            <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))} title={slim ? 'Search (Ctrl/⌘ K)' : undefined} aria-label="Search everything"
              className={cn('flex min-h-[40px] w-full items-center gap-3 rounded-lg border border-slate-200 px-3 text-sm text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800', slim && 'justify-center px-0')}>
              <Search className="h-4 w-4 shrink-0" />{!slim && <><span className="flex-1 text-left">Search</span><kbd className="rounded border border-slate-200 px-1.5 text-[11px] dark:border-slate-700">⌘K</kbd></>}
            </button>
          </div>)}
          <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto p-3">
            {mainItems.map((item) => {
                const active = isActive(item.path);
                return (<Link key={item.path} to={item.path} title={slim ? item.label : undefined} aria-current={active ? 'page' : undefined}
                  className={cn('flex min-h-[40px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-teal-500', slim && 'justify-center px-0',
                    active ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800')}>
                  <item.icon className="h-5 w-5 shrink-0" />
                  {!slim && <span>{item.label}</span>}
                </Link>);
            })}
          </nav>

          <div className="space-y-0.5 border-t border-slate-200 p-2 dark:border-slate-800">
            {NAV_ITEMS.filter(isExternalNavItem).map((item) => (
              <button key={item.path} type="button" onClick={() => openGrowthHub()} title={slim ? item.label : undefined}
                className={cn('flex min-h-[36px] w-full items-center gap-3 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800', slim && 'justify-center px-0')}>
                <item.icon className="h-5 w-5 shrink-0" />
                {!slim && <><span className="flex-1 text-left">{item.label}</span><ExternalLink className="h-3.5 w-3.5 opacity-60" /></>}
              </button>))}
            {canInstall && (<button type="button" onClick={() => void install()} title={slim ? "Install app" : undefined}
              className={cn('flex min-h-[36px] w-full items-center gap-3 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800', slim && 'justify-center px-0')}>
              <Download className="h-5 w-5 shrink-0" />{!slim && <span>Install app</span>}
            </button>)}
            <Link to="/" title={slim ? "Home page" : undefined} className={cn('flex min-h-[36px] items-center gap-3 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800', slim && 'justify-center px-0')}>
              <Home className="h-5 w-5 shrink-0" />{!slim && <span>Home page</span>}
            </Link>
            {mobile && user && (<div className={cn('flex items-center gap-2 rounded-lg px-2 py-1.5', slim && 'flex-col')}>
                {avatar(32)}
                {!slim && <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-slate-900 dark:text-white">{user.name || 'Account'}</p><p className="truncate text-xs text-slate-500 dark:text-slate-400">{user.email || (user.isGuest ? 'Demo account' : user.username)}</p></div>}
                <button type="button" onClick={() => logout()} aria-label="Sign out" title="Sign out" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"><LogOut className="h-4 w-4" /></button>
              </div>)}
            <div className={cn('flex items-center gap-1', slim ? 'flex-col' : 'justify-between')}>
              {mobile ? <ThemeToggle /> : <span />}
              <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 lg:flex">
                {collapsed ? <ChevronsRight className="h-5 w-5" /> : <ChevronsLeft className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>);

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
            {/* Desktop sidebar */}
            <aside className={cn('fixed inset-y-0 left-0 z-40 hidden overflow-y-auto border-r border-slate-200 bg-white transition-[width] duration-200 dark:border-slate-800 dark:bg-slate-900 lg:block', collapsed ? 'w-[72px]' : 'w-64')}>
                {sidebar(collapsed)}
            </aside>

            {/* Mobile / tablet top bar + drawer */}
            <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 lg:hidden">
                <button type="button" onClick={() => setDrawerOpen(true)} aria-label="Open menu" aria-expanded={drawerOpen} className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                    <Menu className="h-5 w-5 text-slate-700 dark:text-slate-200" />
                </button>
                <Link to="/dashboard" className="flex items-center gap-2" aria-label="CareerFlow home">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600"><Briefcase className="h-4 w-4 text-white" /></span>
                    <span className="font-bold text-slate-900 dark:text-white">CareerFlow</span>
                </Link>
                <ThemeToggle />
            </header>
            {drawerOpen && (<div className="fixed inset-0 z-50 lg:hidden">
                <div className="absolute inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
                <aside role="dialog" aria-modal="true" aria-label="Menu" className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
                    <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close menu" className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button>
                    {sidebar(false, true)}
                </aside>
            </div>)}

            <CommandPalette />
            <InterviewFormDialog open={interviewOpen} onOpenChange={setInterviewOpen} interview={null} defaultDate={new Date()} onSuccess={() => setInterviewOpen(false)} />
            <div className={cn('transition-[padding] duration-200', collapsed ? 'lg:pl-[72px]' : 'lg:pl-64')}>
                <header className="sticky top-0 z-30 hidden h-16 items-center gap-4 border-b border-slate-200 bg-white/95 px-8 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:flex">
                    <h2 className="shrink-0 truncate text-sm font-semibold text-slate-900 dark:text-white">{pageTitle}</h2>
                    <div className="ml-auto flex items-center gap-3">
                    <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))} aria-label="Search everything"
                        className="flex h-10 w-44 items-center xl:w-72 2xl:w-96 gap-3 rounded-lg border border-slate-200 px-3 text-sm text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800">
                        <Search className="h-4 w-4 shrink-0" /><span className="flex-1 truncate text-left">Search…</span><kbd className="rounded border border-slate-200 px-1.5 text-[11px] dark:border-slate-700">⌘K</kbd>
                    </button>
                        <button type="button" onClick={() => setInterviewOpen(true)} aria-label="Add interview" className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"><CalendarPlus className="h-4 w-4" /><span className="hidden xl:inline">Add interview</span></button>
                        <Link to="/dashboard/jobs/new" aria-label="Add job" className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-600 px-4 text-sm font-medium text-white hover:bg-teal-700"><Plus className="h-4 w-4" /><span className="hidden xl:inline">Add job</span></Link>
                        <ThemeToggle />
                        {user && (<div className="ml-1 flex items-center gap-2 border-l border-slate-200 pl-3 dark:border-slate-800">
                            {avatar(32)}
                            <div className="hidden min-w-0 xl:block"><p className="max-w-[10rem] truncate text-sm font-medium text-slate-900 dark:text-white">{user.name || 'Account'}</p><p className="max-w-[10rem] truncate text-xs text-slate-500 dark:text-slate-400">{user.email || (user.isGuest ? 'Demo account' : user.username)}</p></div>
                            <button type="button" onClick={() => logout()} aria-label="Sign out" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"><LogOut className="h-4 w-4" /></button>
                        </div>)}
                    </div>
                </header>
                {user?.isGuest && (
                    <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                        Demo mode — sample data only you can see. It is deleted after 24 hours.
                        <button type="button" onClick={() => void resetDemo()} disabled={resetting} className="ml-2 inline-flex min-h-[32px] items-center font-medium underline hover:no-underline disabled:opacity-60">{resetting ? 'Reloading…' : 'Reload sample data'}</button>
                    </div>
                )}
                <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}

export default memo(Layout);
