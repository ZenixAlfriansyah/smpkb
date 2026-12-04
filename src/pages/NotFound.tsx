import { Link } from 'react-router-dom';
export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <p className="text-6xl font-black text-navy-800">404</p>
      <p className="mt-2 text-lg font-bold text-navy-900">Halaman tidak ditemukan</p>
      <p className="mt-1 text-sm text-ink-soft">Alamat yang Anda buka tidak tersedia atau sudah dipindahkan.</p>
      <Link to="/dashboard" className="btn-primary mt-5">Kembali ke Dashboard</Link>
    </div>
  );
}
