import { describe, expect, it } from 'vitest';
import { addDays, evaluateInspection, isGmail, normalizePlate, passwordSchema, registerSchema, registrationDateRange, vehicleSchema } from '../shared/validation';

describe('email Gmail', () => {
  it('menerima Gmail', () => { expect(isGmail('simpkb123@gmail.com')).toBe(true); expect(isGmail('Pengguna@GMAIL.com')).toBe(true); });
  it('menolak non-Gmail', () => { for (const e of ['a@yahoo.com', 'a@hotmail.com', 'a@outlook.com', 'a@gmail.com.evil.io', 'a@notgmail.com']) expect(isGmail(e)).toBe(false); });
});
describe('password', () => {
  it('menolak yang lemah', () => { expect(passwordSchema.safeParse('abc').success).toBe(false); expect(passwordSchema.safeParse('abcdefgh1').success).toBe(false); });
  it('menerima yang kuat', () => expect(passwordSchema.safeParse('Abcdefg1').success).toBe(true));
  it('konfirmasi harus sama', () => {
    const base = { full_name: 'Budi Santoso', email: 'budi@gmail.com', password: 'Abcdefg1', turnstile_token: 't' };
    expect(registerSchema.safeParse({ ...base, confirm_password: 'Beda1234' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, confirm_password: 'Abcdefg1' }).success).toBe(true);
  });
  it('CAPTCHA wajib', () => expect(registerSchema.safeParse({ full_name: 'Budi S', email: 'b@gmail.com', password: 'Abcdefg1', confirm_password: 'Abcdefg1', turnstile_token: '' }).success).toBe(false));
});
describe('nomor polisi', () => {
  it('menormalkan', () => { expect(normalizePlate('g1234ab')).toBe('G 1234 AB'); expect(normalizePlate(' b  12  cd ')).toBe('B 12 CD'); expect(normalizePlate('H 777')).toBe('H 777'); });
});
describe('skema kendaraan', () => {
  const ok = { nama_pemilik: 'Budi Santoso', nomor_kendaraan: 'g1234ab', jenis_kendaraan: 'Bus', merk_tipe: 'Hino RK8', tahun_kendaraan: '2018', nomor_rangka: 'mhk-1234 abcde', nomor_mesin: 'j08e 12345', jenis_pengujian: 'Uji Berkala', tanggal_pendaftaran: '2026-03-09' };
  it('menormalkan data valid', () => { const r = vehicleSchema.parse(ok); expect(r.nomor_kendaraan).toBe('G 1234 AB'); expect(r.nomor_rangka).toBe('MHK1234ABCDE'); expect(r.tahun_kendaraan).toBe(2018); });
  it('menolak enum & tanggal salah', () => {
    expect(vehicleSchema.safeParse({ ...ok, jenis_kendaraan: 'Sepeda' }).success).toBe(false);
    expect(vehicleSchema.safeParse({ ...ok, tanggal_pendaftaran: '2026-02-31' }).success).toBe(false);
    expect(vehicleSchema.safeParse({ ...ok, nomor_kendaraan: '1234' }).success).toBe(false);
  });
});
describe('hasil pengujian & aturan tanggal', () => {
  const all = { lampu: 'memenuhi', pengereman: 'memenuhi', ban_roda: 'memenuhi', emisi_gas_buang: 'memenuhi', dimensi: 'memenuhi', komponen_lain: 'memenuhi' } as const;
  it('Lulus hanya jika semua memenuhi', () => { expect(evaluateInspection({ ...all })).toBe('Lulus'); expect(evaluateInspection({ ...all, dimensi: 'tidak_memenuhi' })).toBe('Tidak Lulus'); });
  it('rentang tanggal per role', () => {
    expect(registrationDateRange('user', '2026-03-09')).toEqual({ min: '2026-03-09', max: '2026-06-07' });
    expect(registrationDateRange('admin', '2026-03-09').min).toBeNull();
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
