import { site } from '@/config/site';
import { cx } from '@/lib/format';

/** Logo instansi — sumber gambar & nama diatur di src/config/site.ts (atau VITE_LOGO_URL). */
export function Logo({ size = 44, light = false, showText = true, className }: { size?: number; light?: boolean; showText?: boolean; className?: string }) {
  return (
    <div className={cx('flex items-center gap-3', className)}>
      <img src={site.logoUrl} alt={`Logo ${site.instansi}`} width={size} height={size} className="shrink-0 rounded-lg bg-white object-contain p-0.5" style={{ width: size, height: size }} />
      {showText && (
        <div className="min-w-0 leading-tight">
          <p className={cx('truncate text-[13px] font-bold', light ? 'text-white' : 'text-navy-900')}>{site.instansi}</p>
          <p className={cx('line-clamp-2 text-[11px]', light ? 'text-slate-300' : 'text-ink-soft')}>{site.unit}</p>
        </div>
      )}
    </div>
  );
}
