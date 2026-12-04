import { ClipboardCheck, FilePlus2, FileBarChart, LayoutDashboard, Car, Users, type LucideIcon } from 'lucide-react';
import type { Role } from '@shared/validation';

export interface NavItem { to: string; label: string; icon: LucideIcon; roles: Role[] }
export const NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['user', 'admin', 'penguji'] },
  { to: '/pendaftaran', label: 'Pendaftaran', icon: FilePlus2, roles: ['user', 'admin'] },
  { to: '/kendaraan', label: 'Data Kendaraan', icon: Car, roles: ['user', 'admin', 'penguji'] },
  { to: '/hasil-pengujian', label: 'Hasil Pengujian', icon: ClipboardCheck, roles: ['admin', 'penguji'] },
  { to: '/laporan', label: 'Laporan', icon: FileBarChart, roles: ['admin', 'penguji'] },
  { to: '/pengguna', label: 'Pengguna', icon: Users, roles: ['admin'] }
];
export const TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard', '/pendaftaran': 'Pendaftaran Kendaraan', '/kendaraan': 'Data Kendaraan',
  '/hasil-pengujian': 'Hasil Pengujian', '/laporan': 'Laporan Pelayanan', '/pengguna': 'Manajemen Pengguna'
};
