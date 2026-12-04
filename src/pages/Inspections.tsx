import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ClipboardList, Lock, XCircle } from 'lucide-react';
import { api, errMsg, qs } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { formatDate } from '@/lib/format';
import { CHECK_KEYS, CHECK_LABELS, evaluateInspection, type CheckKey, type CheckValue } from '@shared/validation';
import type { InspectionRow, PageMeta, Vehicle } from '@shared/types';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Field, Pagination, Select, Skeleton, TableSkeleton, Textarea } from '@/components/ui/ui';
import { cx } from '@/lib/format';

interface Option { id: string; nomor_kendaraan: string; nama_pemilik: string; status: string }
type Checks = Record<CheckKey, CheckValue | null>;
const emptyChecks = (): Checks => ({ lampu: null, pengereman: null, ban_roda: null, emisi_gas_buang: null, dimensi: null, komponen_lain: null });

function Segmented({ label, value, disabled, onChange }: { label: string; value: CheckValue | null; disabled?: boolean; onChange: (v: CheckValue) => void }) {
  const opt = (v: CheckValue, text: string, Icon: typeof CheckCircle2, on: string) => (
    <label className={cx('flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 text-sm font-semibold transition focus-within:ring-2 focus-within:ring-gov-500',
      value === v ? on : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50', disabled && 'cursor-not-allowed opacity-60')}>
      <input type="radio" className="sr-only" name={label} checked={value === v} disabled={disabled} onChange={() => onChange(v)} />
      <Icon className="h-4 w-4" />{text}
    </label>
  );
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm font-semibold text-ink sm:w-1/3">{label}</p>
      <div className="flex flex-1 gap-2 sm:max-w-md">
        {opt('memenuhi', 'Memenuhi', CheckCircle2, 'border-ok-600 bg-ok-50 text-ok-700')}
        {opt('tidak_memenuhi', 'Tidak Memenuhi', XCircle, 'border-bad-600 bg-bad-50 text-bad-700')}
      </div>
    </div>
  );
}

export default function Inspections() {
  const { profile } = useAuth();
  const toast = useToast();
  const isExaminer = profile!.role === 'penguji';
  const [options, setOptions] = useState<Option[]>([]);
  const [optError, setOptError] = useState<string | null>(null);
  const [vid, setVid] = useState('');
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [vLoading, setVLoading] = useState(false);
  const [checks, setChecks] = useState<Checks>(emptyChecks);
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hist, setHist] = useState<InspectionRow[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [hLoading, setHLoading] = useState(true);
  const [hError, setHError] = useState<string | null>(null);

  const loadOptions = useCallback(() => api.get<Option[]>('/api/vehicles/options').then((r) => setOptions(r.data)).catch((e) => setOptError(errMsg(e))), []);
  useEffect(() => { void loadOptions(); }, [loadOptions]);

  const loadHistory = useCallback(async () => {
    setHLoading(true); setHError(null);
    try { const r = await api.get<InspectionRow[]>(`/api/inspections${qs({ vehicle_id: vid, page, page_size: 10 })}`); setHist(r.data); setMeta(r.meta as PageMeta); }
    catch (e) { setHError(errMsg(e)); } finally { setHLoading(false); }
  }, [vid, page]);
  useEffect(() => { void loadHistory(); }, [loadHistory]);
  useEffect(() => { setPage(1); }, [vid]);

  useEffect(() => {
    setChecks(emptyChecks()); setNote('');
    if (!vid) { setVehicle(null); return; }
    setVLoading(true);
    api.get<Vehicle>(`/api/vehicles/${vid}`).then((r) => setVehicle(r.data)).catch((e) => { toast.error(errMsg(e)); setVehicle(null); }).finally(() => setVLoading(false));
  }, [vid]); // eslint-disable-line

  const complete = CHECK_KEYS.every((k) => checks[k]);
  const failing = CHECK_KEYS.filter((k) => checks[k] === 'tidak_memenuhi');
  const result = complete ? evaluateInspection(checks as Record<CheckKey, CheckValue>) : null;

  const save = async () => {
    setSaving(true);
    try {
      await api.post('/api/inspections', { vehicle_id: vid, checks, catatan_penguji: note });
      toast.success('Hasil pengujian berhasil disimpan.');
      setConfirm(false); setChecks(emptyChecks()); setNote('');
      const r = await api.get<Vehicle>(`/api/vehicles/${vid}`); setVehicle(r.data);
      void loadOptions(); setPage(1); await loadHistory();
    } catch (e) { toast.error(errMsg(e)); setConfirm(false); } finally { setSaving(false); }
  };

  const info: [string, string][] = vehicle ? [
    ['Nomor Kendaraan', vehicle.nomor_kendaraan], ['Nama Pemilik', vehicle.nama_pemilik], ['Jenis Kendaraan', vehicle.jenis_kendaraan], ['Merk / Tipe', vehicle.merk_tipe],
    ['Tahun', String(vehicle.tahun_kendaraan)], ['Nomor Rangka', vehicle.nomor_rangka], ['Nomor Mesin', vehicle.nomor_mesin], ['Jenis Pengujian', vehicle.jenis_pengujian]
  ] : [];

  return (
    <div className="space-y-5">
      <div><h2 className="text-lg font-bold uppercase tracking-wide text-navy-900 sm:text-xl">Pemeriksaan dan Hasil Pengujian Kendaraan</h2>
        <p className="text-sm text-ink-soft">Pilih kendaraan, isi enam komponen pemeriksaan, lalu simpan hasil.</p></div>
      {!isExaminer && <p role="status" className="flex items-start gap-2 rounded-lg border border-gov-600/20 bg-gov-50 p-3 text-sm text-gov-700"><Lock className="mt-0.5 h-4 w-4 shrink-0" />Anda masuk sebagai Admin: dapat melihat kendaraan dan riwayat pengujian. Penetapan hasil teknis hanya dapat dilakukan oleh Penguji.</p>}

      <section className="card p-4 sm:p-6">
        <h3 className="section-title mb-4">Pemilihan Kendaraan</h3>
        {optError ? <ErrorState message={optError} onRetry={() => { setOptError(null); void loadOptions(); }} /> : (
          <Field label="Pilih Nomor Kendaraan">{({ id }) => (
            <Select id={id} value={vid} onChange={(e) => setVid(e.target.value)}>
              <option value="">— Pilih nomor kendaraan —</option>
              {options.map((o) => <option key={o.id} value={o.id}>{o.nomor_kendaraan} — {o.nama_pemilik} ({o.status})</option>)}
            </Select>)}</Field>)}
        {vLoading && <Skeleton className="mt-4 h-24 w-full" />}
        {vehicle && !vLoading && (
          <dl className="mt-4 grid gap-x-6 gap-y-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {info.map(([k, v]) => <div key={k}><dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{k}</dt><dd className="break-all text-sm font-semibold text-ink">{v}</dd></div>)}
            <div><dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Status Saat Ini</dt><dd className="mt-0.5"><Badge value={vehicle.status} /></dd></div>
          </dl>)}
      </section>

      <section className="card p-4 sm:p-6">
        <h3 className="section-title mb-1">Pemeriksaan Persyaratan Teknis</h3>
        <div className="divide-y divide-slate-100">
          {CHECK_KEYS.map((k) => <Segmented key={k} label={CHECK_LABELS[k]} value={checks[k]} disabled={!isExaminer || !vehicle} onChange={(v) => setChecks((c) => ({ ...c, [k]: v }))} />)}
        </div>
        <Field label="Catatan Penguji" className="mt-4" hint="Keterangan hasil pemeriksaan, catatan teknis, atau informasi tambahan (maks. 1000 karakter).">
          {({ id }) => <Textarea id={id} value={note} maxLength={1000} disabled={!isExaminer || !vehicle} onChange={(e) => setNote(e.target.value)} />}</Field>

        {isExaminer && (
          <div className="mt-5 flex flex-col gap-3 rounded-lg bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm" aria-live="polite">
              {!vehicle ? <span className="text-ink-soft">Pilih kendaraan terlebih dahulu.</span>
                : !complete ? <span className="text-ink-soft">{CHECK_KEYS.filter((k) => checks[k]).length}/6 komponen terisi.</span>
                : <span className="flex flex-wrap items-center gap-2">Hasil berdasarkan pemeriksaan: <Badge value={result!} />{failing.length > 0 && <span className="text-xs text-bad-700">({failing.length} komponen tidak memenuhi)</span>}</span>}
            </div>
            <Button disabled={!vehicle || !complete} onClick={() => setConfirm(true)}>SIMPAN HASIL PENGUJIAN</Button>
          </div>)}
      </section>

      <section className="card overflow-hidden">
        <div className="p-4 sm:px-6"><h3 className="section-title">Riwayat Hasil Pengujian{vehicle ? ` — ${vehicle.nomor_kendaraan}` : ''}</h3></div>
        {hError ? <ErrorState message={hError} onRetry={loadHistory} /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[640px]">
            <thead><tr>{['Nomor Kendaraan', 'Tanggal', 'Hasil', 'Penguji', 'Catatan'].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            {hLoading ? <TableSkeleton cols={5} /> : <tbody>{hist.map((h) => (
              <tr key={h.id} className="border-t border-slate-100 align-top hover:bg-slate-50">
                <td className="td whitespace-nowrap font-semibold text-navy-900">{h.vehicles?.nomor_kendaraan}</td>
                <td className="td whitespace-nowrap">{formatDate(h.tanggal_pengujian)}</td>
                <td className="td"><Badge value={h.status_hasil} /></td>
                <td className="td">{h.examiner?.full_name ?? '-'}</td>
                <td className="td max-w-xs text-ink-soft">{h.catatan_penguji || '—'}</td>
              </tr>))}</tbody>}
          </table></div>)}
        {!hLoading && !hError && hist.length === 0 && <EmptyState icon={<ClipboardList className="h-7 w-7" />} title="Belum ada riwayat pengujian" description="Hasil pemeriksaan yang disimpan akan tercatat di sini." />}
        {meta && !hError && <Pagination meta={meta} onPage={setPage} />}
      </section>

      <ConfirmDialog open={confirm} title="Konfirmasi Hasil Pengujian" confirmLabel="Simpan Hasil" loading={saving} onConfirm={save} onClose={() => setConfirm(false)}>
        <p>Kendaraan <b className="text-ink">{vehicle?.nomor_kendaraan}</b> — periksa ringkasan sebelum disimpan. Hasil tersimpan sebagai riwayat dan tidak dapat diubah.</p>
        <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
          {CHECK_KEYS.map((k) => <li key={k} className="flex items-center justify-between px-3 py-2 text-sm"><span>{CHECK_LABELS[k]}</span>
            <span className={checks[k] === 'memenuhi' ? 'font-semibold text-ok-700' : 'font-semibold text-bad-700'}>{checks[k] === 'memenuhi' ? 'Memenuhi' : 'Tidak Memenuhi'}</span></li>)}
        </ul>
        <p className="mt-3 flex items-center gap-2">Hasil: {result && <Badge value={result} />}</p>
        {note.trim() && <p className="mt-2 rounded bg-slate-50 p-2 text-xs">Catatan: {note.trim()}</p>}
      </ConfirmDialog>
    </div>
  );
}
