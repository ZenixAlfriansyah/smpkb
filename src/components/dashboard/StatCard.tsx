import type { LucideIcon } from 'lucide-react';
import { useCountUp } from '@/hooks/hooks';
import { Skeleton } from '@/components/ui/ui';
import { cx } from '@/lib/format';

export type Tone = 'navy' | 'warn' | 'ok' | 'bad' | 'blue';
const TONES: Record<Tone, { bar: string; icon: string }> = {
  navy: { bar: 'bg-navy-800', icon: 'bg-navy-800/10 text-navy-800' },
  blue: { bar: 'bg-gov-600', icon: 'bg-gov-50 text-gov-600' },
  warn: { bar: 'bg-warn-600', icon: 'bg-warn-50 text-warn-600' },
  ok: { bar: 'bg-ok-600', icon: 'bg-ok-50 text-ok-600' },
  bad: { bar: 'bg-bad-600', icon: 'bg-bad-50 text-bad-600' }
};

export function StatCard({ title, value, icon: Icon, tone, note, loading }: { title: string; value?: number; icon: LucideIcon; tone: Tone; note?: string; loading?: boolean }) {
  const n = useCountUp(value ?? 0);
  const t = TONES[tone];
  return (
    <div className="card card-hover relative overflow-hidden p-4 sm:p-5">
      <span className={cx('absolute inset-y-0 left-0 w-1', t.bar)} />
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-bold uppercase leading-tight tracking-wide text-slate-500 sm:text-xs">{title}</p>
        <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg sm:h-10 sm:w-10', t.icon)}><Icon className="h-5 w-5" /></span>
      </div>
      {loading ? <Skeleton className="mt-3 h-9 w-16" /> : <p className="mt-2 text-3xl font-black tabular-nums text-navy-900 sm:text-4xl">{n}</p>}
      {note && <p className="mt-1 text-[11px] text-ink-soft sm:text-xs">{note}</p>}
    </div>
  );
}
