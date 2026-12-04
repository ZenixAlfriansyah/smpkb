// Identitas & logo instansi. Ganti lewat variabel lingkungan (VITE_*) atau file ini,
// tanpa menyentuh komponen. Taruh berkas logo di /public/logo/.
const env = import.meta.env;
export const site = {
  name: 'SIM-PKB',
  fullName: 'Sistem Digitalisasi Pendaftaran dan Pelayanan Pengujian Kendaraan Bermotor',
  tagline: 'Pendaftaran, pemeriksaan teknis, dan pelaporan pengujian kendaraan bermotor dalam satu sistem terpadu.',
  instansi: (env.VITE_INSTANSI_NAME as string) || 'Dinas Perhubungan',
  unit: (env.VITE_INSTANSI_UNIT as string) || 'Unit Pelaksana Teknis Pengujian Kendaraan Bermotor',
  logoUrl: (env.VITE_LOGO_URL as string) || '/logo/logo-instansi.svg'
};
