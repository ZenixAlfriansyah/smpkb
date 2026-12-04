import { Hono } from 'hono';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppEnv } from '../env';
import { ApiError, dbError, ok, pageMeta, pageParams, parse, readJson, safeSearch } from '../lib/http';
import { logActivity } from '../lib/supabase';
import { csvResponse, toCsv } from '../lib/csv';
import { requireRole } from '../middleware/auth';
import { rateLimit } from '../middleware/rateLimit';
import { STATUS_KENDARAAN, registrationDateRange, vehicleSchema, todayWIB, type VehicleInput } from '../../shared/validation';
import type { Profile, Vehicle } from '../../shared/types';

export const VEHICLE_COLS =
  'id,owner_id,nama_pemilik,nomor_kendaraan,jenis_kendaraan,merk_tipe,tahun_kendaraan,nomor_rangka,nomor_mesin,jenis_pengujian,tanggal_pendaftaran,status,last_inspection_at,created_at,updated_at';

export const vehicleRoutes = new Hono<AppEnv>();

function applyFilters(query: any, q: Record<string, string>) {
  const status = q.status;
  if (status && (STATUS_KENDARAAN as readonly string[]).includes(status)) query = query.eq('status', status);
  const s = safeSearch(q.q);
  if (s) query = query.or(['nomor_kendaraan', 'nama_pemilik', 'merk_tipe', 'nomor_rangka'].map((f) => `${f}.ilike.%${s}%`).join(','));
  return query;
}

const canModify = (p: Profile, v: Vehicle) => p.role === 'admin' || (p.role === 'user' && v.owner_id === p.id && !v.last_inspection_at);

/** Aturan bisnis tanggal pendaftaran. Saat edit, tanggal yang tidak berubah selalu diterima. */
function assertDate(p: Profile, date: string, existing?: string) {
  if (existing && existing === date) return;
  const { min, max } = registrationDateRange(p.role, todayWIB());
  if (min && date < min) throw new ApiError(422, 'VALIDATION_ERROR', 'Data tidak valid.', { tanggal_pendaftaran: 'Tanggal pendaftaran tidak boleh sebelum hari ini.' });
  if (date > max) throw new ApiError(422, 'VALIDATION_ERROR', 'Data tidak valid.', { tanggal_pendaftaran: 'Tanggal pendaftaran maksimal 90 hari dari hari ini.' });
}

async function assertNoDuplicate(admin: SupabaseClient, v: VehicleInput, excludeId?: string) {
  let q = admin.from('vehicles').select('id,status,jenis_pengujian,tanggal_pendaftaran').eq('nomor_kendaraan', v.nomor_kendaraan).is('deleted_at', null);
  if (excludeId) q = q.neq('id', excludeId);
  const { data, error } = await q;
  if (error) throw dbError(error);
  const dup = data?.find((r) => r.status === 'Proses' || (r.jenis_pengujian === v.jenis_pengujian && r.tanggal_pendaftaran === v.tanggal_pendaftaran));
  if (dup) {
    const msg = dup.status === 'Proses'
      ? `Kendaraan ${v.nomor_kendaraan} masih memiliki pendaftaran berstatus Proses. Selesaikan pengujian tersebut sebelum mendaftar lagi.`
      : `Kendaraan ${v.nomor_kendaraan} sudah didaftarkan untuk ${v.jenis_pengujian} pada tanggal yang sama.`;
    throw new ApiError(409, 'DUPLICATE', msg, { nomor_kendaraan: msg });
  }
}

async function fetchVehicle(c: any, id: string): Promise<Vehicle> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError(404, 'NOT_FOUND', 'Kendaraan tidak ditemukan.');
  const { data, error } = await c.get('db').from('vehicles').select(VEHICLE_COLS).eq('id', id).is('deleted_at', null).maybeSingle();
  if (error) throw dbError(error);
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Kendaraan tidak ditemukan.'); // RLS: milik orang lain tampak sama dengan tidak ada (anti-IDOR)
  return data as Vehicle;
}

vehicleRoutes.get('/', async (c) => {
  const q = c.req.query();
  const { page, size, from, to } = pageParams(q);
  const { data, error, count } = await applyFilters(
    c.get('db').from('vehicles').select(VEHICLE_COLS, { count: 'exact' }).is('deleted_at', null), q
  ).order('created_at', { ascending: false }).range(from, to);
  if (error) throw dbError(error);
  return ok(c, data, pageMeta(page, size, count ?? 0));
});

vehicleRoutes.get('/export', async (c) => {
  const { data, error } = await applyFilters(
    c.get('db').from('vehicles').select(VEHICLE_COLS).is('deleted_at', null), c.req.query()
  ).order('created_at', { ascending: false }).limit(5000);
  if (error) throw dbError(error);
  const csv = toCsv(
    ['Nomor Kendaraan', 'Nama Pemilik', 'Jenis Kendaraan', 'Merk / Tipe', 'Tahun', 'Jenis Pengujian', 'Tanggal Pendaftaran', 'Status'],
    (data as Vehicle[]).map((v) => [v.nomor_kendaraan, v.nama_pemilik, v.jenis_kendaraan, v.merk_tipe, v.tahun_kendaraan, v.jenis_pengujian, v.tanggal_pendaftaran, v.status])
  );
  return csvResponse(csv, `data-kendaraan-${todayWIB()}.csv`);
});

// Opsi dropdown "Pilih Nomor Kendaraan" (hanya admin & penguji)
vehicleRoutes.get('/options', requireRole('admin', 'penguji'), async (c) => {
  const { data, error } = await c.get('db').from('vehicles')
    .select('id,nomor_kendaraan,nama_pemilik,status').is('deleted_at', null).order('created_at', { ascending: false }).limit(500);
  if (error) throw dbError(error);
  return ok(c, data);
});

vehicleRoutes.get('/:id', async (c) => ok(c, await fetchVehicle(c, c.req.param('id'))));

vehicleRoutes.get('/:id/inspections', requireRole('admin', 'penguji'), async (c) => {
  const v = await fetchVehicle(c, c.req.param('id'));
  const { data, error } = await c.get('admin').from('inspections')
    .select('id,vehicle_id,examiner_id,tanggal_pengujian,status_hasil,catatan_penguji,created_at,examiner:profiles(full_name,email),inspection_checks(*)')
    .eq('vehicle_id', v.id).order('tanggal_pengujian', { ascending: false }).order('created_at', { ascending: false });
  if (error) throw dbError(error);
  return ok(c, data);
});

vehicleRoutes.post('/', requireRole('user', 'admin'), rateLimit('vehicle-write', 60, 60_000), async (c) => {
  const p = c.get('profile');
  const v = parse(vehicleSchema, await readJson(c));
  assertDate(p, v.tanggal_pendaftaran);
  await assertNoDuplicate(c.get('admin'), v);

  // owner_id SELALU dari sesi tervalidasi, tidak pernah dari body.
  const { data, error } = await c.get('db').from('vehicles').insert({ ...v, owner_id: p.id }).select(VEHICLE_COLS).single();
  if (error) throw dbError(error);
  await logActivity(c.get('admin'), p.id, 'vehicle_create', 'vehicle', data.id, `Mendaftarkan kendaraan ${data.nomor_kendaraan} (${data.jenis_pengujian})`);
  return ok(c, data, undefined, 201);
});

vehicleRoutes.put('/:id', requireRole('user', 'admin'), rateLimit('vehicle-write', 60, 60_000), async (c) => {
  const p = c.get('profile');
  const old = await fetchVehicle(c, c.req.param('id'));
  if (!canModify(p, old)) {
    throw old.last_inspection_at && p.role === 'user'
      ? new ApiError(409, 'LOCKED', 'Data tidak dapat diubah karena kendaraan sudah memiliki hasil pengujian.')
      : new ApiError(403, 'FORBIDDEN', 'Anda tidak berwenang mengubah data kendaraan ini.');
  }
  const v = parse(vehicleSchema, await readJson(c));
  if (old.last_inspection_at && (v.nomor_kendaraan !== old.nomor_kendaraan || v.nomor_rangka !== old.nomor_rangka || v.jenis_pengujian !== old.jenis_pengujian
      || v.tahun_kendaraan !== old.tahun_kendaraan || v.tanggal_pendaftaran !== old.tanggal_pendaftaran)) {
    throw new ApiError(409, 'LOCKED', 'Nomor polisi, nomor rangka, tahun, jenis pengujian, dan tanggal terkunci karena sudah ada hasil pengujian.');
  }
  assertDate(p, v.tanggal_pendaftaran, old.tanggal_pendaftaran);
  await assertNoDuplicate(c.get('admin'), v, old.id);

  const { data, error } = await c.get('db').from('vehicles').update(v).eq('id', old.id).select(VEHICLE_COLS).maybeSingle();
  if (error) throw dbError(error);
  if (!data) throw new ApiError(403, 'FORBIDDEN', 'Anda tidak berwenang mengubah data kendaraan ini.');
  await logActivity(c.get('admin'), p.id, 'vehicle_update', 'vehicle', old.id, `Mengubah data kendaraan ${data.nomor_kendaraan}`);
  return ok(c, data);
});

// Soft delete: riwayat pemeriksaan & audit tetap utuh.
vehicleRoutes.delete('/:id', requireRole('user', 'admin'), rateLimit('vehicle-write', 60, 60_000), async (c) => {
  const p = c.get('profile');
  const v = await fetchVehicle(c, c.req.param('id'));
  const allowed = p.role === 'admin' || (v.owner_id === p.id && !v.last_inspection_at && v.status === 'Proses');
  if (!allowed) throw new ApiError(403, 'FORBIDDEN', 'Anda tidak berwenang menghapus data ini. Kendaraan yang sudah diperiksa hanya dapat dihapus Admin.');
  const { error } = await c.get('admin').from('vehicles').update({ deleted_at: new Date().toISOString() }).eq('id', v.id).is('deleted_at', null);
  if (error) throw dbError(error);
  await logActivity(c.get('admin'), p.id, 'vehicle_delete', 'vehicle', v.id, `Menghapus data kendaraan ${v.nomor_kendaraan}`);
  return ok(c, { id: v.id });
});
