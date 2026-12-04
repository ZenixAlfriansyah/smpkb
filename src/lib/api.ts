import type { PageMeta } from '@shared/types';
import { supabase } from './supabase';

export class ApiRequestError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: Record<string, string>) { super(message); }
}
export interface ApiResult<T> { data: T; meta?: PageMeta & Record<string, unknown> }

async function headers(json: boolean): Promise<HeadersInit> {
  const { data } = await supabase.auth.getSession();
  const h: Record<string, string> = {};
  if (data.session) h.Authorization = `Bearer ${data.session.access_token}`;
  if (json) h['Content-Type'] = 'application/json';
  return h;
}
async function fail(res: Response): Promise<never> {
  let body: any = null;
  try { body = await res.json(); } catch { /* bukan JSON */ }
  if (res.status === 401) void supabase.auth.signOut();
  throw new ApiRequestError(res.status, body?.error?.code ?? 'ERROR', body?.error?.message ?? 'Terjadi kesalahan. Silakan coba lagi.', body?.error?.fields);
}
async function request<T>(method: string, path: string, body?: unknown, auth = true): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(path, { method, headers: auth ? await headers(body !== undefined) : { 'Content-Type': 'application/json' }, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiRequestError(0, 'NETWORK', 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
  }
  if (!res.ok) return fail(res);
  const json = await res.json();
  return { data: json.data as T, meta: json.meta };
}
export const qs = (p: Record<string, string | number | undefined | null>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== null && v !== '') s.set(k, String(v));
  const out = s.toString();
  return out ? `?${out}` : '';
};
export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
  publicPost: <T>(path: string, body: unknown) => request<T>('POST', path, body, false),
  async download(path: string, fallbackName: string) {
    let res: Response;
    try { res = await fetch(path, { headers: await headers(false) }); } catch { throw new ApiRequestError(0, 'NETWORK', 'Tidak dapat terhubung ke server.'); }
    if (!res.ok) return fail(res);
    const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? fallbackName;
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
};
export const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Terjadi kesalahan.');
