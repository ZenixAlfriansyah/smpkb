import type { Role, StatusKendaraan, JenisKendaraan, JenisPengujian, CheckKey, CheckValue } from './validation';

export interface Profile {
  id: string; full_name: string; email: string; role: Role;
  account_status: 'active' | 'suspended'; created_at: string; updated_at: string;
}
export interface Vehicle {
  id: string; owner_id: string; nama_pemilik: string; nomor_kendaraan: string;
  jenis_kendaraan: JenisKendaraan; merk_tipe: string; tahun_kendaraan: number;
  nomor_rangka: string; nomor_mesin: string; jenis_pengujian: JenisPengujian;
  tanggal_pendaftaran: string; status: StatusKendaraan; last_inspection_at: string | null;
  created_at: string; updated_at: string;
}
export interface InspectionRow {
  id: string; vehicle_id: string; examiner_id: string; tanggal_pengujian: string;
  status_hasil: 'Lulus' | 'Tidak Lulus'; catatan_penguji: string | null; created_at: string;
  vehicles?: { nomor_kendaraan: string; nama_pemilik: string } | null;
  examiner?: { full_name: string; email: string } | null;
  inspection_checks?: ({ id: string; inspection_id: string } & Record<CheckKey, CheckValue>) | null;
}
export interface VehicleStats {
  total: number; proses: number; lulus: number; tidak_lulus: number;
  uji_berkala: number; uji_pertama: number; uji_ulang: number;
}
export interface ActivityLog {
  id: string; user_id: string | null; action: string; entity_type: string | null;
  entity_id: string | null; description: string | null; created_at: string;
}
export interface PageMeta { page: number; page_size: number; total: number; total_pages: number }
