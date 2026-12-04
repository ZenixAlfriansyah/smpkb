import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { dbError, ok } from '../lib/http';
import { VEHICLE_COLS } from './vehicles';

export const dashboardRoutes = new Hono<AppEnv>();

// Semua angka dihitung di database; RLS membatasi pemohon pada kendaraannya sendiri.
dashboardRoutes.get('/', async (c) => {
  const db = c.get('db');
  const role = c.get('profile').role;
  const [stats, recent, insp] = await Promise.all([
    db.rpc('vehicle_stats'),
    db.from('vehicles').select(VEHICLE_COLS).is('deleted_at', null).order('created_at', { ascending: false }).limit(5),
    role === 'user' ? Promise.resolve({ count: null, error: null }) : db.from('inspections').select('id', { count: 'exact', head: true })
  ]);
  if (stats.error) throw dbError(stats.error);
  if (recent.error) throw dbError(recent.error);
  return ok(c, { stats: stats.data, recent: recent.data, inspection_count: insp.count ?? 0 });
});

dashboardRoutes.get('/activity', async (c) => {
  const { data, error } = await c.get('db').from('activity_logs').select('*').order('created_at', { ascending: false }).limit(10);
  if (error) throw dbError(error);
  return ok(c, data);
});
