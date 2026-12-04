import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { SplashScreen } from '@/components/layout/ProtectedRoute';

/** Tujuan redirect Google OAuth. Supabase menukar kode PKCE menjadi sesi; profil dibuat trigger database. */
export default function AuthCallback() {
  const { session, profile, loading } = useAuth();
  const nav = useNavigate();
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const h = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const oauthErr = p.get('error_description') ?? h.get('error_description');
    if (oauthErr) { nav('/login', { replace: true, state: { message: 'Login Google gagal. Pastikan Anda memakai akun Gmail (@gmail.com), lalu coba lagi.' } }); return; }
    if (loading) return;
    if (session && profile) { nav('/dashboard', { replace: true }); return; }
    const t = setTimeout(() => nav('/login', { replace: true }), 4000);
    return () => clearTimeout(t);
  }, [loading, session, profile, nav]);
  return <SplashScreen />;
}
