import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { emailSchema, passwordSchema } from '@shared/validation';
import { Button, Field, Input } from '@/components/ui/ui';
import { SplashScreen } from '@/components/layout/ProtectedRoute';
import { AuthShell } from './AuthShell';

export function ForgotPassword() {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = emailSchema.safeParse(email);
    if (!r.success) { setError(r.error.issues[0].message); return; }
    setError(undefined); setBusy(true);
    const err = await sendPasswordReset(email);
    setBusy(false);
    if (err) setError(err); else setSent(true);
  };
  return (
    <AuthShell>
      {sent ? (
        <div className="text-center"><MailCheck className="mx-auto h-10 w-10 text-ok-600" />
          <h2 className="mt-3 text-lg font-bold text-navy-900">Periksa Email Anda</h2>
          <p className="mt-2 text-sm text-ink-soft">Jika alamat tersebut terdaftar, tautan untuk mengatur ulang password telah dikirim.</p>
          <Link to="/login" className="btn-secondary mt-5 w-full">Kembali ke halaman masuk</Link></div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <div><h2 className="text-xl font-bold text-navy-900">Lupa Password</h2><p className="mt-1 text-sm text-ink-soft">Masukkan email Gmail akun Anda untuk menerima tautan pemulihan.</p></div>
          <Field label="Email Gmail" error={error} required>{({ id, invalid }) => <Input id={id} type="email" inputMode="email" autoComplete="email" value={email} invalid={invalid} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Button type="submit" loading={busy} className="w-full">KIRIM TAUTAN</Button>
          <p className="text-center text-sm"><Link to="/login" className="font-semibold text-gov-600 hover:underline">Kembali ke halaman masuk</Link></p>
        </form>)}
    </AuthShell>
  );
}

export function ResetPassword() {
  const { session, updatePassword, signOut } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [p, setP] = useState(''); const [c, setC] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  // Sesi recovery dibuat otomatis oleh Supabase dari tautan email.
  const [waited, setWaited] = useState(false);
  useState(() => { setTimeout(() => setWaited(true), 2500); });
  if (!session && !waited) return <SplashScreen />;
  if (!session) return <AuthShell><p className="text-sm text-ink-soft">Tautan pemulihan tidak valid atau sudah kedaluwarsa.</p><Link to="/forgot-password" className="btn-primary mt-4 w-full">Minta tautan baru</Link></AuthShell>;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    const pr = passwordSchema.safeParse(p); if (!pr.success) er.p = pr.error.issues[0].message;
    if (p !== c) er.c = 'Konfirmasi password tidak sama.';
    setErrors(er); if (Object.keys(er).length) return;
    setBusy(true);
    const err = await updatePassword(p);
    setBusy(false);
    if (err) { setErrors({ p: err }); return; }
    toast.success('Password berhasil diperbarui. Silakan masuk kembali.');
    await signOut(); nav('/login', { replace: true });
  };
  return (
    <AuthShell>
      <form onSubmit={submit} noValidate className="space-y-4">
        <h2 className="text-xl font-bold text-navy-900">Atur Password Baru</h2>
        <Field label="Password Baru" error={errors.p} required>{({ id, invalid }) => <Input id={id} type="password" autoComplete="new-password" value={p} invalid={invalid} onChange={(e) => setP(e.target.value)} />}</Field>
        <Field label="Ulangi Password Baru" error={errors.c} required>{({ id, invalid }) => <Input id={id} type="password" autoComplete="new-password" value={c} invalid={invalid} onChange={(e) => setC(e.target.value)} />}</Field>
        <Button type="submit" loading={busy} className="w-full">SIMPAN PASSWORD</Button>
      </form>
    </AuthShell>
  );
}
