import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    turnstile?: { render(el: HTMLElement, o: Record<string, unknown>): string; reset(id?: string): void; remove(id?: string): void };
  }
}
let loader: Promise<void> | null = null;
const loadScript = () => (loader ??= new Promise<void>((resolve, reject) => {
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  s.async = true; s.onload = () => resolve(); s.onerror = () => { loader = null; reject(new Error('Gagal memuat CAPTCHA')); };
  document.head.appendChild(s);
}));

export const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;

/** Cloudflare Turnstile. Token hanya dikirim ke backend, yang memverifikasinya via Siteverify. */
export function Turnstile({ onToken, resetSignal = 0, onError }: { onToken: (t: string | null) => void; resetSignal?: number; onError?: (m: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useRef<string>();
  useEffect(() => {
    if (!turnstileSiteKey) return;
    let dead = false;
    loadScript().then(() => {
      if (dead || !box.current || !window.turnstile) return;
      id.current = window.turnstile.render(box.current, {
        sitekey: turnstileSiteKey, language: 'id', theme: 'light',
        callback: (t: string) => onToken(t),
        'expired-callback': () => onToken(null),
        'error-callback': () => { onToken(null); onError?.('CAPTCHA gagal dimuat. Muat ulang halaman.'); }
      });
    }).catch((e: Error) => onError?.(e.message));
    return () => { dead = true; if (id.current) window.turnstile?.remove(id.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (resetSignal && id.current) { onToken(null); window.turnstile?.reset(id.current); } }, [resetSignal]); // eslint-disable-line
  if (!turnstileSiteKey) return <p role="alert" className="rounded-lg bg-bad-50 p-3 text-xs text-bad-700">VITE_TURNSTILE_SITE_KEY belum dikonfigurasi.</p>;
  return <div ref={box} className="min-h-[65px]" />;
}
