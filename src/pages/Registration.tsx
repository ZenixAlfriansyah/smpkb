import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Save, RotateCcw, CalendarDays } from 'lucide-react';
import { api, ApiRequestError, errMsg } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { formatDate } from '@/lib/format';
import { JENIS_KENDARAAN, JENIS_PENGUJIAN, registrationDateRange, todayWIB, vehicleSchema, zodFieldErrors } from '@shared/validation';
import type { Vehicle } from '@shared/types';
import { Button, ErrorState, Field, Input, Select, Skeleton } from '@/components/ui/ui';

type Form = { nama_pemilik: string; nomor_kendaraan: string; jenis_kendaraan: string; merk_tipe: string; tahun_kendaraan: string; nomor_rangka: string; nomor_mesin: string; jenis_pengujian: string; tanggal_pendaftaran: string };
const blank = (): Form => ({ nama_pemilik: '', nomor_kendaraan: '', jenis_kendaraan: '', merk_tipe: '', tahun_kendaraan: '', nomor_rangka: '', nomor_mesin: '', jenis_pengujian: '', tanggal_pendaftaran: todayWIB() });
const fromVehicle = (v: Vehicle): Form => ({ nama_pemilik: v.nama_pemilik, nomor_kendaraan: v.nomor_kendaraan, jenis_kendaraan: v.jenis_kendaraan, merk_tipe: v.merk_tipe, tahun_kendaraan: String(v.tahun_kendaraan), nomor_rangka: v.nomor_rangka, nomor_mesin: v.nomor_mesin, jenis_pengujian: v.jenis_pengujian, tanggal_pendaftaran: v.tanggal_pendaftaran });

export default function Registration() {
  const { id } = useParams();
  const edit = !!id;
  const { profile } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [f, setF] = useState<Form>(blank);
  const [original, setOriginal] = useState<Vehicle | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(edit);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const range = useMemo(() => registrationDateRange(profile!.role), [profile]);
  const locked = !!original?.last_inspection_at;

  useEffect(() => {
    if (!id) { setF(blank()); setOriginal(null); setLoading(false); return; }
    setLoading(true); setLoadError(null);
    api.get<Vehicle>(`/api/vehicles/${id}`).then((r) => { setOriginal(r.data); setF(fromVehicle(r.data)); })
      .catch((e) => setLoadError(errMsg(e))).finally(() => setLoading(false));
  }, [id]);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setF((s) => ({ ...s, [k]: e.target.value })); if (errors[k]) setErrors((x) => ({ ...x, [k]: '' })); };
  const reset = () => { setF(original ? fromVehicle(original) : blank()); setErrors({}); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = vehicleSchema.safeParse(f);
    if (!parsed.success) { setErrors(zodFieldErrors(parsed.error)); toast.error('Periksa kembali isian yang ditandai.'); return; }
    setErrors({}); setBusy(true);
    try {
      if (edit) await api.put(`/api/vehicles/${id}`, parsed.data); else await api.post('/api/vehicles', parsed.data);
      toast.success(edit ? 'Perubahan data kendaraan disimpan.' : 'Pendaftaran berhasil disimpan dengan status Proses.');
      nav('/kendaraan');
    } catch (err) {
      if (err instanceof ApiRequestError && err.fields) setErrors(err.fields);
      toast.error(errMsg(err));
    } finally { setBusy(false); }
  };

  if (loadError) return <div className="card"><ErrorState message={loadError} onRetry={() => nav('/kendaraan')} /></div>;
  const ro = (k: string) => locked && ['nomor_kendaraan', 'nomor_rangka', 'jenis_pengujian', 'tahun_kendaraan', 'tanggal_pendaftaran'].includes(k);

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div>
        <h2 className="text-lg font-bold uppercase tracking-wide text-navy-900 sm:text-xl">{edit ? 'Edit Data Kendaraan' : 'Pendaftaran Pengujian Kendaraan Bermotor'}</h2>
        <p className="text-sm text-ink-soft">Silakan lengkapi informasi kendaraan dan data pemilik dengan benar sebelum mengirimkan pendaftaran.</p>
      </div>
      {locked && <p role="status" className="rounded-lg border border-warn-600/25 bg-warn-50 p-3 text-sm text-warn-700">Kendaraan ini sudah memiliki hasil pengujian. Nomor polisi, nomor rangka, tahun, jenis pengujian, dan tanggal dikunci agar riwayat pemeriksaan tetap utuh.</p>}

      {loading ? <div className="card space-y-4 p-6">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-11 w-full" />)}</div> : (
        <>
          <fieldset className="card p-4 sm:p-6">
            <legend className="section-title float-left mb-4 w-full">Identitas Pemilik</legend>
            <div className="clear-both grid gap-4 sm:grid-cols-2">
              <Field label="Nama Pemilik" error={errors.nama_pemilik} required>{({ id, invalid }) => <Input id={id} value={f.nama_pemilik} invalid={invalid} autoComplete="off" onChange={set('nama_pemilik')} />}</Field>
              <Field label="Nomor Kendaraan / Nomor Polisi" error={errors.nomor_kendaraan} hint="Contoh: G 1234 AB (spasi dirapikan otomatis)" required>
                {({ id, invalid }) => <Input id={id} value={f.nomor_kendaraan} invalid={invalid} disabled={ro('nomor_kendaraan')} className="uppercase" autoCapitalize="characters" autoComplete="off" onChange={set('nomor_kendaraan')} />}</Field>
            </div>
          </fieldset>
          <fieldset className="card p-4 sm:p-6">
            <legend className="section-title float-left mb-4 w-full">Identitas Kendaraan</legend>
            <div className="clear-both grid gap-4 sm:grid-cols-2">
              <Field label="Jenis Kendaraan" error={errors.jenis_kendaraan} required>{({ id, invalid }) => (
                <Select id={id} value={f.jenis_kendaraan} invalid={invalid} onChange={set('jenis_kendaraan')}><option value="">— Pilih jenis kendaraan —</option>{JENIS_KENDARAAN.map((j) => <option key={j}>{j}</option>)}</Select>)}</Field>
              <Field label="Merk / Tipe Kendaraan" error={errors.merk_tipe} required>{({ id, invalid }) => <Input id={id} value={f.merk_tipe} invalid={invalid} onChange={set('merk_tipe')} />}</Field>
              <Field label="Tahun Kendaraan" error={errors.tahun_kendaraan} required>{({ id, invalid }) => <Input id={id} type="number" inputMode="numeric" min={1950} max={new Date().getFullYear() + 1} value={f.tahun_kendaraan} invalid={invalid} disabled={ro('tahun_kendaraan')} onChange={set('tahun_kendaraan')} />}</Field>
              <span className="hidden sm:block" />
              <Field label="Nomor Rangka" error={errors.nomor_rangka} required>{({ id, invalid }) => <Input id={id} value={f.nomor_rangka} invalid={invalid} disabled={ro('nomor_rangka')} className="uppercase" autoComplete="off" onChange={set('nomor_rangka')} />}</Field>
              <Field label="Nomor Mesin" error={errors.nomor_mesin} required>{({ id, invalid }) => <Input id={id} value={f.nomor_mesin} invalid={invalid} className="uppercase" autoComplete="off" onChange={set('nomor_mesin')} />}</Field>
            </div>
          </fieldset>
          <fieldset className="card p-4 sm:p-6">
            <legend className="section-title float-left mb-4 w-full">Informasi Pengujian</legend>
            <div className="clear-both grid gap-4 sm:grid-cols-2">
              <Field label="Jenis Pengujian" error={errors.jenis_pengujian} required>{({ id, invalid }) => (
                <Select id={id} value={f.jenis_pengujian} invalid={invalid} disabled={ro('jenis_pengujian')} onChange={set('jenis_pengujian')}><option value="">— Pilih jenis pengujian —</option>{JENIS_PENGUJIAN.map((j) => <option key={j}>{j}</option>)}</Select>)}</Field>
              <Field label="Tanggal Pendaftaran" error={errors.tanggal_pendaftaran} required
                hint={f.tanggal_pendaftaran ? `${formatDate(f.tanggal_pendaftaran)}${range.min && !edit ? ' · dapat dipilih hari ini s.d. 90 hari ke depan' : ''}` : undefined}>
                {({ id, invalid }) => (
                  <div className="relative">
                    <Input id={id} type="date" lang="id" value={f.tanggal_pendaftaran} invalid={invalid} disabled={ro('tanggal_pendaftaran')} min={edit ? undefined : range.min ?? undefined} max={range.max} onChange={set('tanggal_pendaftaran')} />
                    <CalendarDays className="pointer-events-none absolute right-3 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-slate-400" />
                  </div>)}</Field>
            </div>
          </fieldset>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={reset} disabled={busy}><RotateCcw className="h-4 w-4" />RESET</Button>
            <Button type="submit" loading={busy}><Save className="h-4 w-4" />{edit ? 'SIMPAN PERUBAHAN' : 'SIMPAN PENDAFTARAN'}</Button>
          </div>
        </>)}
    </form>
  );
}
