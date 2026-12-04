import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { ApiError, dbError, ok, pageMeta, pageParams, parse, readJson, safeSearch } from '../lib/http';
import { logActivity } from '../lib/supabase';
import { requireRole } from '../middleware/auth';
import { ACCOUNT_STATUSES, ROLES } from '../../shared/validation';

export const userRoutes = new Hono<AppEnv>();
userRoutes.use('*', requireRole('admin'));

userRoutes.get('/', async (c) => {
  const q = c.req.query();
  const { page, size, from, to } = pageParams(q, 100, 15);
  let query = c.get('admin').from('profiles').select('id,full_name,email,role,account_status,created_at', { count: 'exact' });
  const s = safeSearch(q.q);
  if (s) query = query.or(`full_name.ilike.%${s}%,email.ilike.%${s}%`);
  if (q.role && (ROLES as readonly string[]).includes(q.role)) query = query.eq('role', q.role);
  const { data, error, count } = await query.order('created_at', { ascending: false }).range(from, to);
  if (error) throw dbError(error);
  return ok(c, data, pageMeta(page, size, count ?? 0));
});

const patchSchema = z.object({ role: z.enum(ROLES).optional(), account_status: z.enum(ACCOUNT_STATUSES).optional() })
  .refine((v) => v.role || v.account_status, 'Tidak ada perubahan.');

userRoutes.patch('/:id', async (c) => {
  const me = c.get('profile');
  const id = c.req.param('id');
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
  if (id === me.id) throw new ApiError(409, 'SELF_CHANGE', 'Anda tidak dapat mengubah role atau status akun Anda sendiri.');
  const patch = parse(patchSchema, await readJson(c));

  const admin = c.get('admin');
  const { data: target } = await admin.from('profiles').select('id,email,role').eq('id', id).maybeSingle();
  if (!target) throw new ApiError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
  const { data, error } = await admin.from('profiles').update(patch).eq('id', id).select('id,full_name,email,role,account_status,created_at').single();
  if (error) throw dbError(error);

  const parts = [patch.role && `role ${target.role} → ${patch.role}`, patch.account_status && `status → ${patch.account_status}`].filter(Boolean).join(', ');
  await logActivity(admin, me.id, patch.role ? 'role_change' : 'account_status_change', 'profile', id, `Mengubah akun ${target.email}: ${parts}`);
  return ok(c, data);
});
