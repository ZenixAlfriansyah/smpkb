import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { api, ApiRequestError } from '@/lib/api';
import { registerSchema, zodFieldErrors } from '@shared/validation';
import { Button, Field, Input } from '@/components/ui/ui';
import { Turnstile } from '@/components/Turnstile';
import { AuthShell, GoogleIcon } from './AuthShell';

export default function Register() {
  const { session, profile, signInWithGoogle } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [f, setF] = useState({ full_name: '', email: '', password: '', confirm_password: '' });
  const [token, setToken] = useState<string | null>(null);
  const [reset, setReset] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (session && profile) return <Navigate to="/dashboard" replace />;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = registerSchema.safeParse({ ...f, turnstile_token: token ?? '' });
    if (!parsed.success) { setErrors(zodFieldErrors(parsed.error)); return; }
    setErrors({}); setBusy(true);
    try {
      const r = await api.publicPost<{ requires_verification: boolean }>('/api/auth/register', parsed.data);
      toast.success('Registrasi berhasil.');
      nav('/login', { replace: true, state: { message: r.data.requires_verification ? 'Registrasi berhasil. Kami mengirim tautan verifikasi ke Gmail Anda — buka tautan tersebut, lalu masuk.' : 'Registrasi berhasil. Silakan masuk.' } });
    } catch (err) {
      if (err instanceof ApiRequestError) { setErrors(err.fields ?? {}); setFormError(err.message); } else setFormError('Terjadi kesalahan.');
      setReset((n) => n + 1); // token Turnstile hanya berlaku sekali
    } finally { setBusy(false); }
  };

  return (
    <AuthShell tab="daftar">
      <h2 className="text-xl font-bold text-navy-900">Buat Akun Pemohon</h2>
      <p className="mt-1 text-sm text-ink-soft">Daftar menggunakan akun Gmail untuk mendaftarkan kendaraan.</p>
      <Button variant="secondary" className="mt-5 w-full" onClick={async () => { const er = await signInWithGoogle(); if (er) setFormError(er); }}><GoogleIcon />Daftar dengan Google</Button>
      <div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />atau dengan email<span className="h-px flex-1 bg-slate-200" /></div>
      {formError && <p role="alert" className="mb-4 rounded-lg border border-bad-600/20 bg-bad-50 p-3 text-sm text-bad-700">{formError}</p>}
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Nama Lengkap" error={errors.full_name} required>{({ id, invalid }) => <Input id={id} autoComplete="name" value={f.full_name} invalid={invalid} onChange={set('full_name')} />}</Field>
        <Field label="Email Gmail" error={errors.email} hint="Wajib menggunakan domain @gmail.com" required>{({ id, invalid }) => <Input id={id} type="email" autoComplete="email" inputMode="email" placeholder="nama@gmail.com" value={f.email} invalid={invalid} onChange={set('email')} />}</Field>
        <Field label="Password" error={errors.password} hint="Minimal 8 karakter, memuat huruf besar, huruf kecil, dan angka." required>{({ id, invalid }) => <Input id={id} type="password" autoComplete="new-password" value={f.password} invalid={invalid} onChange={set('password')} />}</Field>
        <Field label="Ulangi Password" error={errors.confirm_password} required>{({ id, invalid }) => <Input id={id} type="password" autoComplete="new-password" value={f.confirm_password} invalid={invalid} onChange={set('confirm_password')} />}</Field>
        <div>
          <Turnstile onToken={setToken} resetSignal={reset} onError={setFormError} />
          {errors.turnstile_token && <p role="alert" className="mt-1 text-xs font-medium text-bad-600">{errors.turnstile_token}</p>}
        </div>
        <Button type="submit" loading={busy} disabled={!token} className="w-full">BUAT AKUN</Button>
      </form>
      <p className="mt-5 text-center text-sm text-ink-soft">Sudah punya akun? <Link to="/login" className="font-semibold text-gov-600 hover:underline">Masuk</Link></p>
    </AuthShell>
  );
}
