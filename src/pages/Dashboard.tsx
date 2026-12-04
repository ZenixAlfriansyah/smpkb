import { Link } from 'react-router-dom';
import { BadgeCheck, CarFront, Hourglass, XOctagon, Car } from 'lucide-react';
import { api } from '@/lib/api';
import { useFetch } from '@/hooks/hooks';
import { useAuth } from '@/contexts/AuthContext';
import { formatDate } from '@/lib/format';
import type { Vehicle, VehicleStats } from '@shared/types';
import { Badge, EmptyState, ErrorState, TableSkeleton } from '@/components/ui/ui';
import { StatCard } from '@/components/dashboard/StatCard';
import { Stepper, STEP_ICONS, type Step } from '@/components/dashboard/Stepper';

interface DashData { stats: VehicleStats; recent: Vehicle[]; inspection_count: number }

export default function Dashboard() {
  const { profile } = useAuth();
  const { data, loading, error, reload } = useFetch(async () => (await api.get<DashData>('/api/dashboard')).data, []);
  const s = data?.stats;
  const staff = profile?.role !== 'user';
  const finished = (s?.lulus ?? 0) + (s?.tidak_lulus ?? 0);
  const steps: Step[] = [
    { name: 'Pendaftaran', icon: STEP_ICONS.FilePlus2, caption: `${s?.total ?? 0} data`, done: (s?.total ?? 0) > 0 },
    { name: 'Verifikasi', icon: STEP_ICONS.SearchCheck, caption: `${s?.proses ?? 0} menunggu`, done: (s?.total ?? 0) > 0 },
    { name: 'Pengujian', icon: STEP_ICONS.Wrench, caption: staff ? `${data?.inspection_count ?? 0} sesi` : `${finished} diuji`, done: finished > 0 },
    { name: 'Hasil', icon: STEP_ICONS.ClipboardCheck, caption: `${finished} terbit`, done: finished > 0 },
    { name: 'Laporan', icon: STEP_ICONS.BarChart3, caption: staff ? 'Tersedia' : 'Internal', done: staff && (s?.total ?? 0) > 0 }
  ];
  const scope = staff ? 'Seluruh pelayanan' : 'Kendaraan Anda';

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-navy-900 sm:text-2xl">Selamat datang, {profile?.full_name.split(' ')[0]}</h2>
        <p className="text-sm text-ink-soft">Ringkasan pelayanan pengujian kendaraan bermotor · {scope}</p>
      </div>
      {error ? <div className="card"><ErrorState message={error} onRetry={reload} /></div> : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <StatCard title="Total Kendaraan" value={s?.total} icon={CarFront} tone="navy" loading={loading} note="Terdaftar" />
          <StatCard title="Sedang Diproses" value={s?.proses} icon={Hourglass} tone="warn" loading={loading} note="Menunggu pengujian" />
          <StatCard title="Lulus Uji" value={s?.lulus} icon={BadgeCheck} tone="ok" loading={loading} note="Memenuhi syarat" />
          <StatCard title="Tidak Lulus" value={s?.tidak_lulus} icon={XOctagon} tone="bad" loading={loading} note="Perlu uji ulang" />
        </div>
      )}

      <section className="card p-4 sm:p-6">
        <h3 className="section-title mb-5">Alur Pelayanan Pengujian Kendaraan Bermotor</h3>
        <Stepper steps={steps} />
      </section>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 p-4 sm:px-6">
          <h3 className="section-title">Aktivitas Kendaraan Terbaru</h3>
          <Link to="/kendaraan" className="btn-secondary btn-sm">Lihat Semua</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px]">
            <thead><tr>{['Nomor Kendaraan', 'Pemilik', 'Jenis', 'Tanggal Daftar', 'Status'].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            {loading ? <TableSkeleton cols={5} /> : (
              <tbody>
                {data?.recent.map((v) => (
                  <tr key={v.id} className="border-t border-slate-100 transition hover:bg-slate-50">
                    <td className="td font-semibold text-navy-900">{v.nomor_kendaraan}</td>
                    <td className="td">{v.nama_pemilik}</td><td className="td">{v.jenis_kendaraan}</td>
                    <td className="td whitespace-nowrap">{formatDate(v.tanggal_pendaftaran)}</td>
                    <td className="td"><Badge value={v.status} /></td>
                  </tr>))}
              </tbody>)}
        </table>
        </div>
        {!loading && !error && data?.recent.length === 0 && (
          <EmptyState icon={<Car className="h-7 w-7" />} title="Belum ada kendaraan terdaftar" description="Data kendaraan yang didaftarkan akan tampil di sini."
            action={profile?.role !== 'penguji' ? <Link to="/pendaftaran" className="btn-primary btn-sm">Daftarkan Kendaraan</Link> : undefined} />)}
      </section>
    </div>
  );
}
