import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

type Kind = 'success' | 'error' | 'info';
interface T { id: number; kind: Kind; message: string }
interface Ctx { success(m: string): void; error(m: string): void; info(m: string): void }
const ToastCtx = createContext<Ctx>(null as never);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const remove = (id: number) => setItems((s) => s.filter((t) => t.id !== id));
  const push = useCallback((kind: Kind, message: string) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s.slice(-3), { id, kind, message }]);
    setTimeout(() => remove(id), kind === 'error' ? 6000 : 3800);
  }, []);
  const api = useMemo<Ctx>(() => ({ success: (m) => push('success', m), error: (m) => push('error', m), info: (m) => push('info', m) }), [push]);
  const icon = { success: <CheckCircle2 className="h-5 w-5 text-ok-600" />, error: <XCircle className="h-5 w-5 text-bad-600" />, info: <Info className="h-5 w-5 text-gov-600" /> };
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="no-print pointer-events-none fixed inset-x-3 top-3 z-[100] flex flex-col items-end gap-2 sm:left-auto sm:right-4 sm:top-4" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="pointer-events-auto flex w-full max-w-sm animate-toast items-start gap-3 rounded-lg border border-slate-200 bg-white p-3.5 shadow-pop">
            {icon[t.kind]}
            <p className="flex-1 text-sm text-ink">{t.message}</p>
            <button onClick={() => remove(t.id)} aria-label="Tutup notifikasi" className="text-slate-400 hover:text-slate-700"><X className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
