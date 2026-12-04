import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from '../env';
import type { Role } from '../../shared/validation';
import type { Profile } from '../../shared/types';
import { ApiError } from '../lib/http';
import { anonClient, serviceClient } from '../lib/supabase';

/** Validasi JWT ke Supabase Auth, lalu ambil profil + role dari database (bukan dari klien). */
export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const h = c.req.header('Authorization');
  const token = h?.startsWith('Bearer ') ? h.slice(7).trim() : '';
  if (!token) throw new ApiError(401, 'UNAUTHENTICATED', 'Sesi tidak ditemukan. Silakan login.');

  const { data, error } = await anonClient(c.env).auth.getUser(token);
  if (error || !data.user) throw new ApiError(401, 'UNAUTHENTICATED', 'Sesi tidak valid atau telah berakhir.');

  const db = anonClient(c.env, token);
  const { data: profile } = await db.from('profiles').select('*').eq('id', data.user.id).maybeSingle();
  if (!profile) throw new ApiError(403, 'PROFILE_MISSING', 'Profil akun tidak ditemukan.');
  if ((profile as Profile).account_status !== 'active') throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'Akun Anda dinonaktifkan. Hubungi administrator.');

  c.set('user', { id: data.user.id, email: data.user.email ?? '' });
  c.set('profile', profile as Profile);
  c.set('db', db);
  c.set('admin', serviceClient(c.env));
  await next();
};

export const requireRole = (...roles: Role[]): MiddlewareHandler<AppEnv> => async (c, next) => {
  if (!roles.includes(c.get('profile').role)) throw new ApiError(403, 'FORBIDDEN', 'Anda tidak memiliki hak akses untuk fitur ini.');
  await next();
};
