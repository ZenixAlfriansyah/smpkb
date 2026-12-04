import { forwardRef, useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { ChevronLeft, ChevronRight, Inbox, Loader2, X } from 'lucide-react';
import { cx } from '@/lib/format';
import type { PageMeta } from '@shared/types';

export const Spinner = ({ className = 'h-4 w-4' }: { className?: string }) => <Loader2 className={cx('animate-spin', className)} aria-hidden />;

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
export function Button({ variant = 'primary', loading, small, className, children, disabled, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean; small?: boolean }) {
  return (
    <button type="button" {...rest} disabled={disabled || loading} className={cx(`btn-${variant}`, small && 'btn-sm', className)}>
      {loading && <Spinner />}{children}
    </button>
  );
}

interface FieldProps { label: string; error?: string; hint?: string; required?: boolean; className?: string; children: (p: { id: string; invalid: boolean; describedBy?: string }) => ReactNode }
export function Field({ label, error, hint, required, className, children }: FieldProps) {
  const id = useId();
  const dId = error ? `${id}-e` : hint ? `${id}-h` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}{required && <span className="text-bad-600"> *</span>}</label>
      {children({ id, invalid: !!error, describedBy: dId })}
      {error ? <p id={`${id}-e`} role="alert" className="mt-1 text-xs font-medium text-bad-600">{error}</p>
        : hint ? <p id={`${id}-h`} className="mt-1 text-xs text-ink-soft">{hint}</p> : null}
    </div>
  );
}
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  ({ invalid, className, ...p }, ref) => <input ref={ref} aria-invalid={invalid || undefined} {...p} className={cx('input', invalid && 'input-err', className)} />);
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(
  ({ invalid, className, ...p }, ref) => <select ref={ref} aria-invalid={invalid || undefined} {...p} className={cx('input pr-8', invalid && 'input-err', className)} />);
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  ({ invalid, className, ...p }, ref) => <textarea ref={ref} aria-invalid={invalid || undefined} {...p} className={cx('input min-h-[96px] py-2.5', invalid && 'input-err', className)} />);

const BADGE: Record<string, string> = {
  Proses: 'bg-warn-50 text-warn-700 ring-warn-600/20', Lulus: 'bg-ok-50 text-ok-700 ring-ok-600/20', 'Tidak Lulus': 'bg-bad-50 text-bad-700 ring-bad-600/20',
  admin: 'bg-gov-50 text-gov-700 ring-gov-600/20', penguji: 'bg-violet-50 text-violet-700 ring-violet-600/20', user: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  active: 'bg-ok-50 text-ok-700 ring-ok-600/20', suspended: 'bg-bad-50 text-bad-700 ring-bad-600/20'
};
export const Badge = ({ value, label }: { value: string; label?: string }) => (
  <span className={cx('inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', BADGE[value] ?? BADGE.user)}>{label ?? value}</span>
);

export const Skeleton = ({ className = 'h-4 w-full' }: { className?: string }) => <div className={cx('skeleton', className)} aria-hidden />;
export const TableSkeleton = ({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) => (
  <tbody>{Array.from({ length: rows }).map((_, r) => (
    <tr key={r} className="border-t border-slate-100">{Array.from({ length: cols }).map((_, c) => <td key={c} className="td"><Skeleton className="h-4 w-full max-w-[140px]" /></td>)}</tr>))}</tbody>
);

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">{icon ?? <Inbox className="h-7 w-7" />}</div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-soft">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
export const ErrorState = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <div role="alert" className="flex flex-col items-center px-6 py-10 text-center">
    <p className="text-sm font-semibold text-bad-700">Data gagal dimuat</p>
    <p className="mt-1 max-w-sm text-sm text-ink-soft">{message}</p>
    {onRetry && <Button variant="secondary" small className="mt-4" onClick={onRetry}>Coba lagi</Button>}
  </div>
);

export function Pagination({ meta, onPage }: { meta: PageMeta; onPage: (p: number) => void }) {
  if (meta.total === 0) return null;
  const from = (meta.page - 1) * meta.page_size + 1;
  const to = Math.min(meta.total, meta.page * meta.page_size);
  return (
    <div className="no-print flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row">
      <p className="text-xs text-ink-soft">Menampilkan {from}–{to} dari {meta.total} data</p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" small disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)} aria-label="Halaman sebelumnya"><ChevronLeft className="h-4 w-4" /></Button>
        <span className="min-w-[88px] text-center text-xs font-semibold text-ink">Hal. {meta.page} / {meta.total_pages}</span>
        <Button variant="secondary" small disabled={meta.page >= meta.total_pages} onClick={() => onPage(meta.page + 1)} aria-label="Halaman berikutnya"><ChevronRight className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}

export function Modal({ open, title, onClose, children, footer, wide }: { open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; prev?.focus(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-navy-950/55 p-0 animate-fade sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        className={cx('flex max-h-[92vh] w-full animate-pop flex-col rounded-t-2xl bg-white shadow-pop sm:rounded-2xl', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-bold text-navy-900">{title}</h2>
          <button onClick={onClose} aria-label="Tutup" className="rounded-md p-1 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-col-reverse gap-2 border-t border-slate-100 px-5 py-3 sm:flex-row sm:justify-end">{footer}</div>}
      </div>
    </div>
  );
}
export function ConfirmDialog({ open, title, children, confirmLabel, danger, loading, onConfirm, onClose }:
  { open: boolean; title: string; children: ReactNode; confirmLabel: string; danger?: boolean; loading?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal open={open} title={title} onClose={loading ? () => {} : onClose}
      footer={<><Button variant="secondary" onClick={onClose} disabled={loading}>Batal</Button><Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>{confirmLabel}</Button></>}>
      <div className="text-sm text-ink-soft">{children}</div>
    </Modal>
  );
}
