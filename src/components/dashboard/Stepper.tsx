import { BarChart3, Check, ClipboardCheck, FilePlus2, SearchCheck, Wrench, type LucideIcon } from 'lucide-react';
import { cx } from '@/lib/format';

export interface Step { name: string; icon: LucideIcon; caption: string; done: boolean }
export const STEP_ICONS = { FilePlus2, SearchCheck, Wrench, ClipboardCheck, BarChart3 };

export function Stepper({ steps }: { steps: Step[] }) {
  return (
    <ol className="grid grid-cols-5" aria-label="Alur pelayanan">
      {steps.map((s, i) => {
        const Icon = s.icon;
        return (
          <li key={s.name} className="relative flex flex-col items-center px-0.5 text-center">
            {i > 0 && <span className={cx('absolute right-1/2 top-5 h-0.5 w-full -translate-y-1/2 sm:top-6', steps[i - 1].done && s.done ? 'bg-gov-600' : 'bg-slate-200')} />}
            <span className={cx('relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors sm:h-12 sm:w-12',
              s.done ? 'border-gov-600 bg-gov-600 text-white' : 'border-slate-300 bg-white text-slate-400')}>
              <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className={cx('absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ring-2 ring-white sm:h-5 sm:w-5 sm:text-[10px]',
                s.done ? 'bg-ok-600 text-white' : 'bg-slate-200 text-slate-600')}>{s.done ? <Check className="h-2.5 w-2.5" /> : i + 1}</span>
            </span>
            <span className="mt-2 text-[10px] font-bold leading-tight text-navy-900 sm:text-xs">{s.name}</span>
            <span className="mt-0.5 text-[9px] leading-tight text-ink-soft sm:text-[11px]">{s.caption}</span>
          </li>
        );
      })}
    </ol>
  );
}
