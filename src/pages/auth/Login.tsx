import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { emailSchema } from '@shared/validation';
import { Button, Field, Input } from '@/components/ui/ui';
import { AuthShell, GoogleIcon } from './AuthShell';

export default function Login() {
  const { signIn, signInWithGoogle, session, profile, authError, clearAuthError } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const loc = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>((loc.state as any)?.message ?? null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (authError) { setFormError(authError); clearAuthError(); } }, [authError, clearAuthError]);
  if (session && profile) return <Navigate to={(loc.state as any)?.from ?? '/dashboard'} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: typeof errors = {};
    const em = emailSchema.safeParse(email); if (!em.success) er.email = em.error.issues[0].message;
    if (!password) er.password = 'Password wajib diisi.';
    setErrors(er); setFormError(null);
    if (Object.keys(er).length) return;
    setBusy(true);
    const err = await signIn(email, password);
    setBusy(false);
    if (err) { setFormError(err); return; }
    toast.success('Login berhasil.');
    nav('/dashboard', { replace: true });
  };
  const google = async () => { const err = await signInWithGoogle(); if (err) setFormError(err); };

  return (
    <AuthShell tab="masuk">
      <h2 className="text-xl font-bold text-navy-900">Masuk ke Akun</h2>
      <p className="mt-1 text-sm text-ink-soft">Gunakan akun yang sudah terdaftar untuk mengakses layanan.</p>
      {formError && <p role="alert" className="mt-4 rounded-lg border border-bad-600/20 bg-bad-50 p-3 text-sm text-bad-700">{formError}</p>}
      <form onSubmit={submit} noValidate className="mt-5 space-y-4">
        <Field label="Email Gmail" error={errors.email} required>
          {({ id, invalid, describedBy }) => <Input id={id} type="email" autoComplete="email" inputMode="email" placeholder="nama@gmail.com" value={email} invalid={invalid} aria-describedby={describedBy} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <Field label="Password" error={errors.password} required>
          {({ id, invalid, describedBy }) => (
            <div className="relative">
              <Input id={id} type={show ? 'text' : 'password'} autoComplete="current-password" value={password} invalid={invalid} aria-describedby={describedBy} className="pr-11" onChange={(e) => setPassword(e.target.value)} />
              <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'} className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-slate-500">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
            </div>)}
        </Field>
        <div className="text-right"><Link to="/forgot-password" className="text-sm font-semibold text-gov-600 hover:underline">Lupa password?</Link></div>
        <Button type="submit" loading={busy} className="w-full">MASUK</Button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />atau<span className="h-px flex-1 bg-slate-200" /></div>
      <Button variant="secondary" className="w-full" onClick={google}><GoogleIcon />Masuk dengan Google</Button>
      <p className="mt-5 text-center text-sm text-ink-soft">Belum punya akun? <Link to="/register" className="font-semibold text-gov-600 hover:underline">Daftar</Link></p>
    </AuthShell>
  );
}
