import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError, dbError, ok, pageMeta, pageParams, parse, readJson } from '../lib/http';
import { requireRole } from '../middleware/auth';
import { rateLimit } from '../middleware/rateLimit';
import { inspectionSchema } from '../../shared/validation';

export const inspectionRoutes = new Hono<AppEnv>();

const COLS = 'id,vehicle_id,examiner_id,tanggal_pengujian,status_hasil,catatan_penguji,created_at,vehicles(nomor_kendaraan,nama_pemilik),examiner:profiles(full_name,email)';

// Seluruh endpoint hasil pengujian TERTUTUP untuk pemohon (403), bukan hanya disembunyikan di UI.
inspectionRoutes.use('*', requireRole('admin', 'penguji'));

inspectionRoutes.get('/', async (c) => {
  const q = c.req.query();
  const { page, size, from, to } = pageParams(q);
  // Service client dipakai agar nama penguji lain dapat ditampilkan; akses sudah dibatasi role di atas.
  let query = c.get('admin').from('inspections').select(COLS, { count: 'exact' });
  if (q.vehicle_id && /^[0-9a-f-]{36}$/i.test(q.vehicle_id)) query = query.eq('vehicle_id', q.vehicle_id);
  const { data, error, count } = await query.order('tanggal_pengujian', { ascending: false }).order('created_at', { ascending: false }).range(from, to);
  if (error) throw dbError(error);
  return ok(c, data, pageMeta(page, size, count ?? 0));
});

inspectionRoutes.get('/:id', async (c) => {
  const id = c.req.param('id');
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError(404, 'NOT_FOUND', 'Pemeriksaan tidak ditemukan.');
  const { data, error } = await c.get('admin').from('inspections').select(`${COLS},inspection_checks(*)`).eq('id', id).maybeSingle();
  if (error) throw dbError(error);
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Pemeriksaan tidak ditemukan.');
  return ok(c, data);
});

// Hanya Penguji yang berwenang menetapkan hasil teknis. Hasil (Lulus/Tidak Lulus) dihitung
// ulang di database dari enam komponen — nilai dari klien tidak dipercaya.
inspectionRoutes.post('/', requireRole('penguji'), rateLimit('inspection-write', 60, 60_000), async (c) => {
  const body = parse(inspectionSchema, await readJson(c));
  const { data, error } = await c.get('admin').rpc('submit_inspection', {
    p_vehicle_id: body.vehicle_id, p_examiner_id: c.get('profile').id, p_checks: body.checks, p_catatan: body.catatan_penguji
  });
  if (error) throw dbError(error);
  return ok(c, data, undefined, 201);
});
