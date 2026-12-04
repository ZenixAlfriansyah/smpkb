import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, ChevronRight, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { api } from '@/lib/api';
import { cx, timeAgo } from '@/lib/format';
import { site } from '@/config/site';
import { ROLE_LABELS } from '@shared/validation';
import type { ActivityLog } from '@shared/types';
import { Badge } from '@/components/ui/ui';
import { Logo } from './Logo';
import { NAV, TITLES } from './nav';

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { profile, signOut } = useAuth();
  const items = NAV.filter((n) => profile && n.roles.includes(profile.role));
  return (
    <div className="flex h-full flex-col bg-navy-900 text-white">
      <div className="border-b border-white/10 p-5">
        <Logo light />
        <div className="mt-5">
          <p className="text-2xl font-black tracking-tight">{site.name}</p>
          <p className="mt-1 text-[11px] leading-snug text-slate-300">Digitalisasi pendaftaran dan pelayanan pengujian kendaraan bermotor.</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Navigasi utama">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} onClick={onNavigate}
            className={({ isActive }) => cx('flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-150',
              isActive ? 'bg-gov-600 text-white shadow-sm' : 'text-slate-300 hover:bg-white/10 hover:text-white')}>
            <Icon className="h-[18px] w-[18px]" />{label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <button onClick={() => void signOut()} className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white">
          <LogOut className="h-[18px] w-[18px]" />Keluar
        </button>
      </div>
    </div>
  );
}

function useOutside(ref: React.RefObject<HTMLElement>, close: () => void) {
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, close]);
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [seen, setSeen] = useState(() => localStorage.getItem('pkb_notif_seen') ?? '');
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, () => setOpen(false));
  useEffect(() => {
    const load = () => api.get<ActivityLog[]>('/api/dashboard/activity').then((r) => setLogs(r.data)).catch(() => {});
    load(); const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, []);
  const unread = logs.filter((l) => l.created_at > seen).length;
  const toggle = () => {
    setOpen((o) => !o);
    if (!open && logs[0]) { localStorage.setItem('pkb_notif_seen', logs[0].created_at); setSeen(logs[0].created_at); } // preferensi UI saja
  };
  return (
    <div ref={ref} className="relative">
      <button onClick={toggle} aria-label="Notifikasi aktivitas" aria-expanded={open} className="relative flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100">
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-bad-600 px-1 text-[10px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(92vw,360px)] animate-pop overflow-hidden rounded-xl border border-slate-200 bg-white shadow-pop">
          <p className="border-b border-slate-100 px-4 py-3 text-sm font-bold text-navy-900">Aktivitas Terbaru</p>
          <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {logs.length === 0 && <li className="px-4 py-8 text-center text-sm text-ink-soft">Belum ada aktivitas.</li>}
            {logs.map((l) => (
              <li key={l.id} className="px-4 py-3"><p className="text-sm text-ink">{l.description}</p><p className="mt-0.5 text-xs text-ink-soft">{timeAgo(l.created_at)}</p></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { profile, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, () => setOpen(false));
  if (!profile) return null;
  const initial = (profile.full_name || profile.email)[0]?.toUpperCase();
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-[40px] items-center gap-2 rounded-lg px-1.5 transition hover:bg-slate-100 sm:px-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-800 text-sm font-bold text-white">{initial}</span>
        <span className="hidden text-left leading-tight md:block">
          <span className="block max-w-[150px] truncate text-[13px] font-semibold text-ink">{profile.full_name}</span>
          <span className="block text-[11px] text-ink-soft">{ROLE_LABELS[profile.role]}</span>
        </span>
        <ChevronDown className="hidden h-4 w-4 text-slate-500 md:block" />
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-64 animate-pop rounded-xl border border-slate-200 bg-white p-2 shadow-pop">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold text-ink">{profile.full_name}</p>
            <p className="truncate text-xs text-ink-soft">{profile.email}</p>
            <div className="mt-2"><Badge value={profile.role} label={ROLE_LABELS[profile.role]} /></div>
          </div>
          <button onClick={() => void signOut()} className="mt-1 flex min-h-[40px] w-full items-center gap-2 rounded-lg px-3 text-sm font-medium text-bad-700 transition hover:bg-bad-50"><LogOut className="h-4 w-4" />Keluar</button>
        </div>
      )}
    </div>
  );
}

export function AppLayout() {
  const [drawer, setDrawer] = useState(false);
  const { pathname } = useLocation();
  const nav = useNavigate();
  const toast = useToast();
  const { authError } = useAuth();
  const root = '/' + (pathname.split('/')[1] ?? '');
  const title = TITLES[root] ?? 'SIM-PKB';
  const sub = pathname.includes('/edit') ? 'Edit Data' : null;
  useEffect(() => { setDrawer(false); }, [pathname]);
  useEffect(() => { if (authError) { toast.error(authError); nav('/login'); } }, [authError]); // eslint-disable-line

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 lg:block"><Sidebar /></aside>
      {drawer && <div className="no-print fixed inset-0 z-40 bg-navy-950/55 animate-fade lg:hidden" onClick={() => setDrawer(false)} />}
      <aside className={cx('no-print fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] transition-transform duration-300 ease-out lg:hidden', drawer ? 'translate-x-0' : '-translate-x-full')} aria-hidden={!drawer}>
        <button onClick={() => setDrawer(false)} aria-label="Tutup menu" className="absolute right-2 top-2 z-10 rounded-md p-2 text-white/80 hover:bg-white/10"><X className="h-5 w-5" /></button>
        <Sidebar onNavigate={() => setDrawer(false)} />
      </aside>

      <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-3 backdrop-blur sm:px-6">
        <button onClick={() => setDrawer(true)} aria-label="Buka menu" className="flex h-10 w-10 items-center justify-center rounded-lg text-navy-800 hover:bg-slate-100 lg:hidden"><Menu className="h-6 w-6" /></button>
        <div className="min-w-0 flex-1">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[11px] text-ink-soft">
            <Link to="/dashboard" className="hover:text-gov-700">{site.name}</Link>
            <ChevronRight className="h-3 w-3" /><span className={sub ? '' : 'font-semibold text-ink'}>{title}</span>
            {sub && <><ChevronRight className="h-3 w-3" /><span className="font-semibold text-ink">{sub}</span></>}
          </nav>
          <h1 className="truncate text-base font-bold text-navy-900 sm:text-lg">{sub ? `${title} — ${sub}` : title}</h1>
        </div>
        <Notifications />
        <UserMenu />
      </header>

      <main className="mx-auto w-full max-w-7xl p-3 sm:p-6">
        <div key={pathname} className="animate-page"><Outlet /></div>
      </main>
    </div>
  );
}
