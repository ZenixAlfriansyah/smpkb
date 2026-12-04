import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { dbError, ok, pageMeta, pageParams, parse } from '../lib/http';
import { requireRole } from '../middleware/auth';
import { csvResponse, toCsv } from '../lib/csv';
import { dateRangeSchema, todayWIB } from '../../shared/validation';
import type { Vehicle } from '../../shared/types';

export const reportRoutes = new Hono<AppEnv>();
reportRoutes.use('*', requireRole('admin', 'penguji'));

const range = (q: Record<string, string>) => parse(dateRangeSchema, { from: q.from || undefined, to: q.to || undefined });
const COLS = 'id,nomor_kendaraan,nama_pemilik,jenis_pengujian,tanggal_pendaftaran,status';

function listQuery(db: any, r: { from?: string; to?: string }) {
  let q = db.from('vehicles').select(COLS, { count: 'exact' }).is('deleted_at', null);
  if (r.from) q = q.gte('tanggal_pendaftaran', r.from);
  if (r.to) q = q.lte('tanggal_pendaftaran', r.to);
  return q.order('tanggal_pendaftaran', { ascending: false }).order('created_at', { ascending: false });
}

reportRoutes.get('/summary', async (c) => {
  const r = range(c.req.query());
  const { data, error } = await c.get('db').rpc('vehicle_stats', { p_from: r.from ?? null, p_to: r.to ?? null });
  if (error) throw dbError(error);
  return ok(c, { stats: data, period: { from: r.from ?? null, to: r.to ?? null }, generated_at: new Date().toISOString() });
});

// all=1 dipakai halaman cetak (maks. 2000 baris); selain itu dipaginasi.
reportRoutes.get('/vehicles', async (c) => {
  const q = c.req.query();
  const r = range(q);
  if (q.all === '1') {
    const { data, error, count } = await listQuery(c.get('db'), r).limit(2000);
    if (error) throw dbError(error);
    return ok(c, data, { total: count ?? 0, truncated: (count ?? 0) > 2000 });
  }
  const { page, size, from, to } = pageParams(q, 100, 20);
  const { data, error, count } = await listQuery(c.get('db'), r).range(from, to);
  if (error) throw dbError(error);
  return ok(c, data, pageMeta(page, size, count ?? 0));
});

reportRoutes.get('/export', async (c) => {
  const r = range(c.req.query());
  const { data, error } = await listQuery(c.get('db'), r).limit(5000);
  if (error) throw dbError(error);
  const csv = toCsv(
    ['No', 'Nomor Kendaraan', 'Pemilik', 'Jenis Pengujian', 'Tanggal Pendaftaran', 'Status'],
    (data as Vehicle[]).map((v, i) => [i + 1, v.nomor_kendaraan, v.nama_pemilik, v.jenis_pengujian, v.tanggal_pendaftaran, v.status])
  );
  return csvResponse(csv, `laporan-pkb-${r.from ?? 'awal'}_${r.to ?? todayWIB()}.csv`);
});
