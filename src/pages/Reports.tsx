import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, CalendarCheck2, CarFront, Download, FileText, Hourglass, Printer, RefreshCcw, RotateCw, XOctagon } from 'lucide-react';
import { api, errMsg, qs } from '@/lib/api';
import { useToast } from '@/contexts/ToastContext';
import { formatDate, formatDateTime } from '@/lib/format';
import { site } from '@/config/site';
import type { PageMeta, VehicleStats } from '@shared/types';
import { Badge, Button, EmptyState, ErrorState, Field, Input, Pagination, TableSkeleton } from '@/components/ui/ui';
import { StatCard } from '@/components/dashboard/StatCard';
import { Logo } from '@/components/layout/Logo';

interface Row { id: string; nomor_kendaraan: string; nama_pemilik: string; jenis_pengujian: string; tanggal_pendaftaran: string; status: string }
interface Summary { stats: VehicleStats; period: { from: string | null; to: string | null }; generated_at: string }
const PAGE_SIZE = 20;

export default function Reports() {
  const toast = useToast();
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const [applied, setApplied] = useState({ from: '', to: '' });
  const [page, setPage] = useState(1);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [printRows, setPrintRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState<'print' | 'csv' | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [s, r] = await Promise.all([
        api.get<Summary>(`/api/reports/summary${qs(applied)}`),
        api.get<Row[]>(`/api/reports/vehicles${qs({ ...applied, page, page_size: PAGE_SIZE })}`)
      ]);
      setSummary(s.data); setRows(r.data); setMeta(r.meta as PageMeta);
    } catch (e) { setError(errMsg(e)); } finally { setLoading(false); }
  }, [applied, page]);
  useEffect(() => { void load(); }, [load]);

  const apply = () => {
    if (from && to && from > to) { toast.error('Tanggal akhir harus setelah tanggal mulai.'); return; }
    setPage(1); setApplied({ from, to });
  };
  const resetFilter = () => { setFrom(''); setTo(''); setPage(1); setApplied({ from: '', to: '' }); };

  const print = async () => {
    setBusy('print');
    try {
      const r = await api.get<Row[]>(`/api/reports/vehicles${qs({ ...applied, all: 1 })}`);
      setPrintRows(r.data);
      if ((r.meta as any)?.truncated) toast.info('Cetak dibatasi 2.000 baris pertama. Gunakan CSV untuk data lengkap.');
      setTimeout(() => { window.print(); setPrintRows(null); }, 150);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  };
  const csv = async () => {
    setBusy('csv');
    try { await api.download(`/api/reports/export${qs(applied)}`, 'laporan-pkb.csv'); toast.success('Laporan CSV berhasil diunduh.'); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  };

  const s = summary?.stats;
  const period = applied.from || applied.to ? `${applied.from ? formatDate(applied.from) : 'Awal'} s.d. ${applied.to ? formatDate(applied.to) : 'Sekarang'}` : 'Seluruh periode';
  const table = (data: Row[], offset: number) => data.map((v, i) => (
    <tr key={v.id} className="border-t border-slate-100">
      <td className="td text-ink-soft">{offset + i + 1}</td><td className="td whitespace-nowrap font-semibold">{v.nomor_kendaraan}</td><td className="td">{v.nama_pemilik}</td>
      <td className="td whitespace-nowrap">{v.jenis_pengujian}</td><td className="td whitespace-nowrap">{formatDate(v.tanggal_pendaftaran)}</td><td className="td"><Badge value={v.status} /></td>
    </tr>));
  const head = <thead><tr>{['No', 'Nomor Kendaraan', 'Pemilik', 'Jenis Pengujian', 'Tanggal', 'Status'].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>;

  return (
    <div className="space-y-5">
      <div className="print-only mb-4 border-b-2 border-navy-900 pb-3">
        <Logo />
        <p className="mt-2 text-base font-bold">LAPORAN PELAYANAN PENGUJIAN KENDARAAN BERMOTOR</p>
        <p className="text-xs">Periode: {period} · Dicetak: {formatDateTime(new Date().toISOString())}</p>
      </div>

      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><h2 className="text-lg font-bold uppercase tracking-wide text-navy-900 sm:text-xl">Laporan Pelayanan Pengujian Kendaraan Bermotor</h2>
          <p className="text-sm text-ink-soft">{site.instansi} · ringkasan pelayanan berdasarkan data terdaftar.</p></div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" loading={busy === 'csv'} onClick={csv} disabled={!!error}><Download className="h-4 w-4" />UNDUH LAPORAN CSV</Button>
          <Button loading={busy === 'print'} onClick={print} disabled={!!error}><Printer className="h-4 w-4" />CETAK LAPORAN</Button>
        </div>
      </div>

      <section className="card no-print p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label="Tanggal Mulai">{({ id }) => <Input id={id} type="date" lang="id" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />}</Field>
          <Field label="Tanggal Akhir">{({ id }) => <Input id={id} type="date" lang="id" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />}</Field>
          <div className="flex gap-2"><Button onClick={apply}><RefreshCcw className="h-4 w-4" />Terapkan</Button><Button variant="secondary" onClick={resetFilter}>Reset</Button></div>
        </div>
      </section>

      {error ? <div className="card"><ErrorState message={error} onRetry={load} /></div> : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            <StatCard title="Total Kendaraan" value={s?.total} icon={CarFront} tone="navy" loading={loading} />
            <StatCard title="Sedang Diproses" value={s?.proses} icon={Hourglass} tone="warn" loading={loading} />
            <StatCard title="Lulus Uji" value={s?.lulus} icon={BadgeCheck} tone="ok" loading={loading} />
            <StatCard title="Tidak Lulus" value={s?.tidak_lulus} icon={XOctagon} tone="bad" loading={loading} />
            <StatCard title="Uji Berkala" value={s?.uji_berkala} icon={CalendarCheck2} tone="blue" loading={loading} />
            <StatCard title="Uji Ulang" value={s?.uji_ulang} icon={RotateCw} tone="blue" loading={loading} />
          </div>
          <section className="card p-4 sm:p-5">
            <h3 className="section-title mb-3">Informasi Laporan</h3>
            <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div><dt className="text-[11px] font-bold uppercase text-slate-500">Tanggal Laporan</dt><dd className="font-medium">{summary ? formatDateTime(summary.generated_at) : '…'}</dd></div>
              <div><dt className="text-[11px] font-bold uppercase text-slate-500">Periode</dt><dd className="font-medium">{period}</dd></div>
              <div><dt className="text-[11px] font-bold uppercase text-slate-500">Per Status</dt><dd className="font-medium">Proses {s?.proses ?? 0} · Lulus {s?.lulus ?? 0} · Tidak Lulus {s?.tidak_lulus ?? 0}</dd></div>
              <div><dt className="text-[11px] font-bold uppercase text-slate-500">Per Jenis Pengujian</dt><dd className="font-medium">Berkala {s?.uji_berkala ?? 0} · Pertama {s?.uji_pertama ?? 0} · Ulang {s?.uji_ulang ?? 0}</dd></div>
            </dl>
          </section>
        </>)}

      <section className="card overflow-hidden no-print">
        <div className="p-4 sm:px-6"><h3 className="section-title">Rincian Data Laporan</h3></div>
        {!error && <div className="overflow-x-auto"><table className="w-full min-w-[640px]">{head}
          {loading ? <TableSkeleton cols={6} /> : <tbody>{table(rows, ((meta?.page ?? 1) - 1) * PAGE_SIZE)}</tbody>}</table></div>}
        {!loading && !error && rows.length === 0 && <EmptyState icon={<FileText className="h-7 w-7" />} title="Tidak ada data pada periode ini" description="Ubah rentang tanggal untuk melihat data lain." />}
        {meta && !error && <Pagination meta={meta} onPage={setPage} />}
      </section>

      {printRows && (
        <div className="print-only">
          <table className="w-full text-xs">{head}<tbody>{table(printRows, 0)}</tbody></table>
          <p className="mt-3 text-[10px] text-slate-500">Total {printRows.length} kendaraan · Dokumen dihasilkan oleh {site.name}.</p>
        </div>)}
    </div>
  );
}
