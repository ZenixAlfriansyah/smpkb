import type { Context } from 'hono';
import type { ZodError, ZodTypeAny, z } from 'zod';
import { zodFieldErrors } from '../../shared/validation';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}
export const ok = (c: Context, data: unknown, meta?: unknown, status = 200) =>
  c.json({ ok: true, data, ...(meta ? { meta } : {}) }, status as 200);
export const validationError = (e: ZodError) => new ApiError(422, 'VALIDATION_ERROR', 'Data yang dikirim tidak valid.', zodFieldErrors(e));
export const parse = <T extends ZodTypeAny>(schema: T, input: unknown): z.infer<T> => {
  const r = schema.safeParse(input);
  if (!r.success) throw validationError(r.error);
  return r.data;
};

export async function readJson(c: Context): Promise<unknown> {
  try { return await c.req.json(); } catch { throw new ApiError(400, 'BAD_JSON', 'Body permintaan harus berupa JSON yang valid.'); }
}

export function pageParams(q: Record<string, string>, max = 100, def = 10) {
  const page = Math.max(1, parseInt(q.page ?? '1', 10) || 1);
  const size = Math.min(max, Math.max(1, parseInt(q.page_size ?? String(def), 10) || def));
  return { page, size, from: (page - 1) * size, to: (page - 1) * size + size - 1 };
}
export const pageMeta = (page: number, size: number, total: number) => ({
  page, page_size: size, total, total_pages: Math.max(1, Math.ceil(total / size))
});

/** Hilangkan karakter yang punya arti khusus dalam filter PostgREST / pola LIKE. */
export const safeSearch = (s: string | undefined) => (s ?? '').replace(/[%*,()\\_:"']/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

export const dbError = (e: { code?: string; message?: string }): ApiError => {
  if (e.code === '23505') return new ApiError(409, 'DUPLICATE', 'Data duplikat: kendaraan ini sudah terdaftar untuk pengujian yang sama atau masih berstatus Proses.');
  if (e.code === '42501' || e.code === 'PGRST301') return new ApiError(403, 'FORBIDDEN', 'Anda tidak memiliki izin untuk tindakan ini.');
  if (e.code === 'P0002') return new ApiError(404, 'NOT_FOUND', e.message || 'Data tidak ditemukan.');
  if (e.code === '22023') return new ApiError(422, 'VALIDATION_ERROR', e.message || 'Data tidak valid.');
  if (e.message?.includes('terkunci')) return new ApiError(409, 'LOCKED', 'Data identitas kendaraan terkunci karena sudah memiliki hasil pengujian.');
  console.error('DB error', e.code, e.message);
  return new ApiError(500, 'DB_ERROR', 'Terjadi kesalahan pada database. Silakan coba lagi.');
};
