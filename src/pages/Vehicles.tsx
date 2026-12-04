import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Car, Download, Eye, Pencil, Search, Trash2 } from 'lucide-react';
import { api, errMsg, qs } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useDebounce } from '@/hooks/hooks';
import { formatDate, formatDateTime } from '@/lib/format';
import { CHECK_KEYS, CHECK_LABELS, STATUS_KENDARAAN } from '@shared/validation';
import type { InspectionRow, PageMeta, Profile, Vehicle } from '@shared/types';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Input, Modal, Pagination, Select, Skeleton, TableSkeleton } from '@/components/ui/ui';

const PAGE_SIZE = 10;

const canEdit = (p: Profile, v: Vehicle) => p.role === 'admin' || (p.role === 'user' && v.owner_id === p.id && !v.last_inspection_at);
const canDelete = (p: Profile, v: Vehicle) => p.role === 'admin' || (p.role === 'user' && v.owner_id === p.id && !v.last_inspection_at);

function DetailModal({ vehicle, onClose, staff }: { vehicle: Vehicle | null; onClose: () => void; staff: boolean }) {
  const [history, setHistory] = useState<InspectionRow[] | null>(null);
  useEffect(() => {
    setHistory(null);
    if (vehicle && staff) api.get<InspectionRow[]>(`/api/vehicles/${vehicle.id}/inspections`).then((r) => setHistory(r.data)).catch(() => setHistory([]));
  }, [vehicle, staff]);
  if (!vehicle) return null;
  const rows: [string, string][] = [
    ['Nomor Kendaraan', vehicle.nomor_kendaraan], ['Nama Pemilik', vehicle.nama_pemilik], ['Jenis Kendaraan', vehicle.jenis_kendaraan],
    ['Merk / Tipe', vehicle.merk_tipe], ['Tahun', String(vehicle.tahun_kendaraan)], ['Nomor Rangka', vehicle.nomor_rangka],
    ['Nomor Mesin', vehicle.nomor_mesin], ['Jenis Pengujian', vehicle.jenis_pengujian], ['Tanggal Pendaftaran', formatDate(vehicle.tanggal_pendaftaran)]
  ];
  return (
    <Modal open title="Detail Kendaraan" onClose={onClose} wide footer={<Button variant="secondary" onClick={onClose}>Tutup</Button>}>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {rows.map(([k, v]) => <div key={k}><dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{k}</dt><dd className="break-all text-sm font-medium text-ink">{v}</dd></div>)}
        <div><dt className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Status</dt><dd className="mt-0.5"><Badge value={vehicle.status} /></dd></div>
      </dl>
      {staff && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <h3 className="section-title mb-3">Riwayat Pengujian</h3>
          {history === null ? <Skeleton className="h-16 w-full" /> : history.length === 0 ? <p className="text-sm text-ink-soft">Belum ada pemeriksaan.</p> : (
            <ul className="space-y-3">{history.map((h) => (
              <li key={h.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold">{formatDate(h.tanggal_pengujian)}</span><Badge value={h.status_hasil} /></div>
                <p className="mt-1 text-xs text-ink-soft">Penguji: {h.examiner?.full_name ?? '-'} · {formatDateTime(h.created_at)}</p>
                {h.inspection_checks && <p className="mt-2 text-xs text-ink-soft">{CHECK_KEYS.filter((k) => h.inspection_checks![k] === 'tidak_memenuhi').map((k) => CHECK_LABELS[k]).join(', ') || 'Seluruh komponen memenuhi'}{CHECK_KEYS.some((k) => h.inspection_checks![k] === 'tidak_memenuhi') ? ' — tidak memenuhi' : ''}</p>}
                {h.catatan_penguji && <p className="mt-1 text-sm">{h.catatan_penguji}</p>}
              </li>))}</ul>)}
        </div>)}
    </Modal>
  );
}

export default function Vehicles() {
  const { profile } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounce(search);
  const [rows, setRows] = useState<Vehicle[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<Vehicle | null>(null);
  const [toDelete, setToDelete] = useState<Vehicle | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const p = profile!;
  const filterQs = { q: dq.trim(), status };

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const r = await api.get<Vehicle[]>(`/api/vehicles${qs({ ...filterQs, page, page_size: PAGE_SIZE })}`);
      setRows(r.data); setMeta(r.meta as PageMeta);
    } catch (e) { setError(errMsg(e)); } finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dq, status, page]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setPage(1); }, [dq, status]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.del(`/api/vehicles/${toDelete.id}`);
      toast.success(`Data ${toDelete.nomor_kendaraan} dihapus.`);
      setToDelete(null);
      if (rows.length === 1 && page > 1) setPage(page - 1); else await load();
    } catch (e) { toast.error(errMsg(e)); } finally { setDeleting(false); }
  };
  const exportCsv = async () => {
    setExporting(true);
    try { await api.download(`/api/vehicles/export${qs(filterQs)}`, 'data-kendaraan.csv'); toast.success('CSV berhasil diunduh.'); }
    catch (e) { toast.error(errMsg(e)); } finally { setExporting(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><h2 className="text-lg font-bold uppercase tracking-wide text-navy-900 sm:text-xl">Data Kendaraan Terdaftar</h2>
          <p className="text-sm text-ink-soft">{p.role === 'user' ? 'Kendaraan yang Anda daftarkan.' : 'Seluruh kendaraan yang terdaftar dalam sistem.'}</p></div>
        <div className="flex gap-2">
          {p.role !== 'penguji' && <Link to="/pendaftaran" className="btn-primary">+ Pendaftaran</Link>}
          <Button variant="secondary" loading={exporting} onClick={exportCsv}><Download className="h-4 w-4" />Export CSV</Button>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="grid gap-3 p-4 sm:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nomor kendaraan, pemilik, merk, atau nomor rangka…" className="pl-9" aria-label="Cari kendaraan" />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status"><option value="">Semua Status</option>{STATUS_KENDARAAN.map((s) => <option key={s}>{s}</option>)}</Select>
        </div>
        {error ? <ErrorState message={error} onRetry={load} /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px]">
              <thead><tr>{['No', 'Nomor Kendaraan', 'Pemilik', 'Jenis', 'Merk', 'Tahun', 'Jenis Uji', 'Status', 'Aksi'].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
              {loading ? <TableSkeleton rows={6} cols={9} /> : (
                <tbody>{rows.map((v, i) => (
                  <tr key={v.id} className="border-t border-slate-100 transition hover:bg-slate-50">
                    <td className="td text-ink-soft">{(page - 1) * PAGE_SIZE + i + 1}</td>
                    <td className="td whitespace-nowrap font-semibold text-navy-900">{v.nomor_kendaraan}</td>
                    <td className="td">{v.nama_pemilik}</td><td className="td whitespace-nowrap">{v.jenis_kendaraan}</td>
                    <td className="td">{v.merk_tipe}</td><td className="td">{v.tahun_kendaraan}</td>
                    <td className="td whitespace-nowrap">{v.jenis_pengujian}</td>
                    <td className="td"><Badge value={v.status} /></td>
                    <td className="td"><div className="flex gap-1">
                      <button className="rounded-md p-2 text-gov-600 hover:bg-gov-50" title="Detail" aria-label={`Detail ${v.nomor_kendaraan}`} onClick={() => setDetail(v)}><Eye className="h-4 w-4" /></button>
                      {p.role !== 'penguji' && (canEdit(p, v)
                        ? <Link className="rounded-md p-2 text-warn-600 hover:bg-warn-50" title="Edit" aria-label={`Edit ${v.nomor_kendaraan}`} to={`/pendaftaran/${v.id}/edit`}><Pencil className="h-4 w-4" /></Link>
                        : <span className="cursor-not-allowed rounded-md p-2 text-slate-300" title="Tidak dapat diedit: sudah ada hasil pengujian"><Pencil className="h-4 w-4" /></span>)}
                      {p.role !== 'penguji' && (canDelete(p, v)
                        ? <button className="rounded-md p-2 text-bad-600 hover:bg-bad-50" title="Hapus" aria-label={`Hapus ${v.nomor_kendaraan}`} onClick={() => setToDelete(v)}><Trash2 className="h-4 w-4" /></button>
                        : <span className="cursor-not-allowed rounded-md p-2 text-slate-300" title="Tidak dapat dihapus"><Trash2 className="h-4 w-4" /></span>)}
                    </div></td>
                  </tr>))}</tbody>)}
            </table>
          </div>)}
        {!loading && !error && rows.length === 0 && (
          <EmptyState icon={<Car className="h-7 w-7" />} title={dq || status ? 'Tidak ada data yang cocok' : 'Belum ada kendaraan terdaftar'}
            description={dq || status ? 'Ubah kata kunci atau filter status.' : 'Mulai dengan mendaftarkan kendaraan untuk pengujian.'}
            action={!dq && !status && p.role !== 'penguji' ? <Link to="/pendaftaran" className="btn-primary btn-sm">Daftarkan Kendaraan</Link> : undefined} />)}
        {meta && !error && <Pagination meta={meta} onPage={setPage} />}
      </div>

      <DetailModal vehicle={detail} onClose={() => setDetail(null)} staff={p.role !== 'user'} />
      <ConfirmDialog open={!!toDelete} title="Hapus Data Kendaraan?" confirmLabel="Ya, Hapus" danger loading={deleting} onConfirm={confirmDelete} onClose={() => setToDelete(null)}>
        Data kendaraan <b className="text-ink">{toDelete?.nomor_kendaraan}</b> milik {toDelete?.nama_pemilik} akan dihapus dari daftar. Riwayat dan jejak audit tetap tersimpan di sistem.
      </ConfirmDialog>
    </div>
  );
}
