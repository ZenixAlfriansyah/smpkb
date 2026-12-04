import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LifeBuoy, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/layout/Logo';
import { site } from '@/config/site';
import { cx } from '@/lib/format';

export function AuthShell({ children, tab }: { children: ReactNode; tab?: 'masuk' | 'daftar' }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden flex-col justify-between bg-navy-900 p-10 text-white lg:flex">
        <Logo light size={52} />
        <div>
          <p className="text-5xl font-black tracking-tight">{site.name}</p>
          <p className="mt-3 max-w-md text-lg font-semibold leading-snug text-slate-100">{site.fullName}</p>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">{site.tagline}</p>
          <ul className="mt-8 space-y-3 text-sm text-slate-200">
            {['Pendaftaran kendaraan secara daring', 'Pemantauan status pengujian real-time', 'Pencatatan hasil pemeriksaan oleh penguji'].map((t) => (
              <li key={t} className="flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-sky-300" />{t}</li>))}
          </ul>
        </div>
        <p className="text-xs text-slate-400">© {new Date().getFullYear()} {site.instansi}. Seluruh akses dicatat dan dilindungi autentikasi.</p>
      </aside>
      <main className="flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md animate-page">
          <Logo className="mb-6 lg:hidden" />
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-gov-600 lg:hidden">{site.name}</p>
          {tab && (
            <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-200/70 p-1 text-sm font-semibold" role="tablist">
              <Link to="/login" role="tab" aria-selected={tab === 'masuk'} className={cx('rounded-lg py-2.5 text-center transition', tab === 'masuk' ? 'bg-white text-navy-900 shadow-card' : 'text-slate-600 hover:text-navy-900')}>MASUK</Link>
              <Link to="/register" role="tab" aria-selected={tab === 'daftar'} className={cx('rounded-lg py-2.5 text-center transition', tab === 'daftar' ? 'bg-white text-navy-900 shadow-card' : 'text-slate-600 hover:text-navy-900')}>DAFTAR</Link>
            </div>
          )}
          <div className="card p-6 sm:p-8">{children}</div>
          <p className="mt-4 flex items-start gap-2 text-xs text-ink-soft"><LifeBuoy className="mt-0.5 h-4 w-4 shrink-0" />
            Bantuan akses: gunakan akun Gmail. Jika lupa password, pilih “Lupa password”. Kendala lain, hubungi administrator {site.instansi}.</p>
        </div>
      </main>
    </div>
  );
}

export const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.7 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.6 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.9-4.7l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.4 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
);
