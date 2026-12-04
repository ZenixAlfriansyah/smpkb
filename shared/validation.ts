import { z, type ZodError } from 'zod';

export const JENIS_KENDARAAN = ['Mobil Penumpang', 'Mobil Barang', 'Bus', 'Truk', 'Pick Up', 'Mobil Khusus'] as const;
export const JENIS_PENGUJIAN = ['Uji Berkala', 'Uji Pertama', 'Uji Ulang'] as const;
export const STATUS_KENDARAAN = ['Proses', 'Lulus', 'Tidak Lulus'] as const;
export const ROLES = ['user', 'admin', 'penguji'] as const;
export const ACCOUNT_STATUSES = ['active', 'suspended'] as const;
export const CHECK_KEYS = ['lampu', 'pengereman', 'ban_roda', 'emisi_gas_buang', 'dimensi', 'komponen_lain'] as const;
export const CHECK_VALUES = ['memenuhi', 'tidak_memenuhi'] as const;

export type JenisKendaraan = (typeof JENIS_KENDARAAN)[number];
export type JenisPengujian = (typeof JENIS_PENGUJIAN)[number];
export type StatusKendaraan = (typeof STATUS_KENDARAAN)[number];
export type Role = (typeof ROLES)[number];
export type CheckKey = (typeof CHECK_KEYS)[number];
export type CheckValue = (typeof CHECK_VALUES)[number];

export const CHECK_LABELS: Record<CheckKey, string> = {
  lampu: 'Lampu-lampu',
  pengereman: 'Sistem Pengereman',
  ban_roda: 'Ban dan Roda',
  emisi_gas_buang: 'Emisi / Gas Buang',
  dimensi: 'Dimensi Kendaraan',
  komponen_lain: 'Komponen Lain'
};

export const ROLE_LABELS: Record<Role, string> = { user: 'Pemohon', admin: 'Admin', penguji: 'Penguji' };

// ---------- Helper normalisasi ----------
/** "g1234ab" / "G  1234   ab" -> "G 1234 AB" */
export function normalizePlate(input: string): string {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const m = raw.match(/^([A-Z]{1,2})(\d{1,4})([A-Z]{0,3})$/);
  if (!m) return input.toUpperCase().trim().replace(/\s+/g, ' ');
  return [m[1], m[2], m[3]].filter(Boolean).join(' ');
}
export const isValidPlate = (v: string) => /^[A-Z]{1,2} \d{1,4}( [A-Z]{1,3})?$/.test(normalizePlate(v));
export const normalizeCode = (v: string) => v.toUpperCase().replace(/[\s-]/g, '');
export const isGmail = (e: string) => /^[a-z0-9._%+-]+@gmail\.com$/i.test(e.trim());

export function isValidDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Tanggal hari ini di zona WIB (YYYY-MM-DD). */
export const todayWIB = (): string => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Aturan tanggal pendaftaran:
 *  - Pemohon: hari ini s.d. 90 hari ke depan (penjadwalan).
 *  - Admin: boleh tanggal lampau (pencatatan susulan) s.d. 90 hari ke depan.
 */
export function registrationDateRange(role: Role, today = todayWIB()): { min: string | null; max: string } {
  return { min: role === 'admin' ? null : today, max: addDays(today, 90) };
}

// ---------- Skema ----------
export const emailSchema = z
  .string({ required_error: 'Email wajib diisi.' })
  .trim()
  .min(1, 'Email wajib diisi.')
  .refine(isGmail, 'Email wajib menggunakan domain @gmail.com.');

export const passwordSchema = z
  .string({ required_error: 'Password wajib diisi.' })
  .min(8, 'Password minimal 8 karakter.')
  .max(72, 'Password maksimal 72 karakter.')
  .regex(/[a-z]/, 'Password harus memuat huruf kecil.')
  .regex(/[A-Z]/, 'Password harus memuat huruf besar.')
  .regex(/\d/, 'Password harus memuat angka.');

export const registerSchema = z
  .object({
    full_name: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter.').max(100, 'Nama lengkap terlalu panjang.'),
    email: emailSchema,
    password: passwordSchema,
    confirm_password: z.string().min(1, 'Ulangi password wajib diisi.'),
    turnstile_token: z.string({ required_error: 'Selesaikan CAPTCHA.' }).min(1, 'Selesaikan CAPTCHA.')
  })
  .refine((v) => v.password === v.confirm_password, { path: ['confirm_password'], message: 'Konfirmasi password tidak sama.' });

export const vehicleSchema = z.object({
  nama_pemilik: z.string({ required_error: 'Nama pemilik wajib diisi.' }).trim().min(3, 'Nama pemilik minimal 3 karakter.').max(100, 'Nama pemilik maksimal 100 karakter.'),
  nomor_kendaraan: z
    .string({ required_error: 'Nomor kendaraan wajib diisi.' })
    .trim()
    .min(1, 'Nomor kendaraan wajib diisi.')
    .refine(isValidPlate, 'Format nomor polisi tidak valid (contoh: G 1234 AB).')
    .transform(normalizePlate),
  jenis_kendaraan: z.enum(JENIS_KENDARAAN, { errorMap: () => ({ message: 'Pilih jenis kendaraan.' }) }),
  merk_tipe: z.string({ required_error: 'Merk / tipe wajib diisi.' }).trim().min(2, 'Merk / tipe minimal 2 karakter.').max(100, 'Merk / tipe terlalu panjang.'),
  tahun_kendaraan: z.coerce
    .number({ invalid_type_error: 'Tahun kendaraan wajib diisi.' })
    .int('Tahun harus berupa bilangan bulat.')
    .min(1950, 'Tahun minimal 1950.')
    .max(new Date().getFullYear() + 1, 'Tahun kendaraan tidak valid.'),
  nomor_rangka: z
    .string({ required_error: 'Nomor rangka wajib diisi.' })
    .trim()
    .transform(normalizeCode)
    .refine((v) => /^[A-Z0-9]{5,25}$/.test(v), 'Nomor rangka 5–25 karakter huruf/angka.'),
  nomor_mesin: z
    .string({ required_error: 'Nomor mesin wajib diisi.' })
    .trim()
    .transform(normalizeCode)
    .refine((v) => /^[A-Z0-9]{3,25}$/.test(v), 'Nomor mesin 3–25 karakter huruf/angka.'),
  jenis_pengujian: z.enum(JENIS_PENGUJIAN, { errorMap: () => ({ message: 'Pilih jenis pengujian.' }) }),
  tanggal_pendaftaran: z.string({ required_error: 'Tanggal wajib diisi.' }).refine(isValidDate, 'Tanggal tidak valid.')
});
export type VehicleInput = z.infer<typeof vehicleSchema>;

const checkField = z.enum(CHECK_VALUES, { errorMap: () => ({ message: 'Wajib dipilih.' }) });
export const inspectionSchema = z.object({
  vehicle_id: z.string().uuid('Pilih kendaraan terlebih dahulu.'),
  checks: z.object({
    lampu: checkField, pengereman: checkField, ban_roda: checkField,
    emisi_gas_buang: checkField, dimensi: checkField, komponen_lain: checkField
  }),
  catatan_penguji: z.string().trim().max(1000, 'Catatan maksimal 1000 karakter.').optional().default('')
});
export type InspectionInput = z.infer<typeof inspectionSchema>;

export function evaluateInspection(checks: Record<CheckKey, CheckValue>): 'Lulus' | 'Tidak Lulus' {
  return CHECK_KEYS.every((k) => checks[k] === 'memenuhi') ? 'Lulus' : 'Tidak Lulus';
}

export const dateRangeSchema = z
  .object({
    from: z.string().refine(isValidDate, 'Tanggal mulai tidak valid.').optional(),
    to: z.string().refine(isValidDate, 'Tanggal akhir tidak valid.').optional()
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, { path: ['to'], message: 'Tanggal akhir harus setelah tanggal mulai.' });

/** ZodError -> { field: pesan } */
export function zodFieldErrors(err: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const key = i.path.join('.') || '_';
    if (!out[key]) out[key] = i.message;
  }
  return out;
}
