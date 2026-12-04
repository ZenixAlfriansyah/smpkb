import { useCallback, useEffect, useState } from 'react';
import { Search, Users as UsersIcon } from 'lucide-react';
import { api, errMsg, qs } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useDebounce } from '@/hooks/hooks';
import { formatDate } from '@/lib/format';
import { ROLES, ROLE_LABELS, type Role } from '@shared/validation';
import type { PageMeta, Profile } from '@shared/types';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Input, Pagination, Select, TableSkeleton } from '@/components/ui/ui';

type Row = Pick<Profile, 'id' | 'full_name' | 'email' | 'role' | 'account_status' | 'created_at'>;
type Change = { user: Row; role?: Role; account_status?: 'active' | 'suspended' };

export default function Users() {
  const { profile } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState(''); const dq = useDebounce(search);
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Row[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [change, setChange] = useState<Change | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { const r = await api.get<Row[]>(`/api/admin/users${qs({ q: dq.trim(), role, page, page_size: 15 })}`); setRows(r.data); setMeta(r.meta as PageMeta); }
    catch (e) { setError(errMsg(e)); } finally { setLoading(false); }
  }, [dq, role, page]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setPage(1); }, [dq, role]);

  const apply = async () => {
    if (!change) return;
    setSaving(true);
    try {
      await api.patch(`/api/admin/users/${change.user.id}`, { ...(change.role ? { role: change.role } : {}), ...(change.account_status ? { account_status: change.account_status } : {}) });
      toast.success('Perubahan akun disimpan.'); setChange(null); await load();
    } catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div><h2 className="text-lg font-bold uppercase tracking-wide text-navy-900 sm:text-xl">Manajemen Pengguna</h2>
        <p className="text-sm text-ink-soft">Berikan role Admin atau Penguji, dan nonaktifkan akun bila diperlukan. Pengguna baru selalu berstatus Pemohon.</p></div>
      <div className="card overflow-hidden">
        <div className="grid gap-3 p-4 sm:grid-cols-[1fr_220px]">
          <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input className="pl-9" placeholder="Cari nama atau email…" aria-label="Cari pengguna" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <Select aria-label="Filter role" value={role} onChange={(e) => setRole(e.target.value)}><option value="">Semua Role</option>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</Select>
        </div>
        {error ? <ErrorState message={error} onRetry={load} /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[760px]">
            <thead><tr>{['Nama', 'Email', 'Terdaftar', 'Role', 'Status', 'Aksi'].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            {loading ? <TableSkeleton cols={6} /> : <tbody>{rows.map((u) => {
              const self = u.id === profile!.id;
              return (
                <tr key={u.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="td font-semibold text-navy-900">{u.full_name}{self && <span className="ml-2 text-xs font-normal text-ink-soft">(Anda)</span>}</td>
                  <td className="td">{u.email}</td><td className="td whitespace-nowrap">{formatDate(u.created_at)}</td>
                  <td className="td"><Select aria-label={`Role ${u.email}`} className="min-h-[36px] w-36 py-0 text-xs" disabled={self} value={u.role} onChange={(e) => setChange({ user: u, role: e.target.value as Role })}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</Select></td>
                  <td className="td"><Badge value={u.account_status} label={u.account_status === 'active' ? 'Aktif' : 'Nonaktif'} /></td>
                  <td className="td"><Button small variant="secondary" disabled={self} onClick={() => setChange({ user: u, account_status: u.account_status === 'active' ? 'suspended' : 'active' })}>{u.account_status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}</Button></td>
                </tr>);
            })}</tbody>}
          </table></div>)}
        {!loading && !error && rows.length === 0 && <EmptyState icon={<UsersIcon className="h-7 w-7" />} title="Pengguna tidak ditemukan" />}
        {meta && !error && <Pagination meta={meta} onPage={setPage} />}
      </div>
      <ConfirmDialog open={!!change} title="Konfirmasi Perubahan Akun" confirmLabel="Ya, Terapkan" loading={saving} danger={change?.account_status === 'suspended'} onConfirm={apply} onClose={() => setChange(null)}>
        {change?.role ? <>Ubah role <b className="text-ink">{change.user.email}</b> dari {ROLE_LABELS[change.user.role]} menjadi <b className="text-ink">{ROLE_LABELS[change.role]}</b>? Hak akses berubah segera.</>
          : <>{change?.account_status === 'suspended' ? 'Nonaktifkan' : 'Aktifkan kembali'} akun <b className="text-ink">{change?.user.email}</b>?</>}
      </ConfirmDialog>
    </div>
  );
}
