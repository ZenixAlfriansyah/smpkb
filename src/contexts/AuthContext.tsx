import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { Profile } from '@shared/types';
import { supabase } from '@/lib/supabase';
import { api, ApiRequestError } from '@/lib/api';

interface AuthState {
  session: Session | null; profile: Profile | null; loading: boolean; authError: string | null;
  signIn(email: string, password: string): Promise<string | null>;
  signInWithGoogle(): Promise<string | null>;
  signOut(): Promise<void>;
  sendPasswordReset(email: string): Promise<string | null>;
  updatePassword(password: string): Promise<string | null>;
  clearAuthError(): void;
}
const Ctx = createContext<AuthState>(null as never);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const loadedFor = useRef<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setSessionReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); setSessionReady(true); });
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (!sessionReady) return;
    if (!userId) { loadedFor.current = null; setProfile(null); return; }
    if (loadedFor.current === userId) return;
    loadedFor.current = userId;
    setProfileLoading(true);
    // Role & status diambil dari server (database) — bukan dari token/klien.
    api.get<Profile>('/api/profile')
      .then((r) => setProfile(r.data))
      .catch(async (e: unknown) => {
        if (e instanceof ApiRequestError && (e.status === 403 || e.status === 401)) setAuthError(e.message);
        else setAuthError('Gagal memuat profil. Silakan coba login kembali.');
        loadedFor.current = null;
        await supabase.auth.signOut();
      })
      .finally(() => setProfileLoading(false));
  }, [userId, sessionReady]);

  const signIn = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (!error) return null;
    if (error.code === 'email_not_confirmed') return 'Email belum diverifikasi. Periksa kotak masuk Gmail Anda.';
    return 'Email atau password salah.'; // pesan seragam, tidak membocorkan keberadaan akun
  }, []);
  const signInWithGoogle = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/auth/callback` } });
    return error ? 'Gagal memulai login Google. Silakan coba lagi.' : null;
  }, []);
  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    loadedFor.current = null; setProfile(null); setSession(null);
  }, []);
  const sendPasswordReset = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/reset-password` });
    return error && error.status === 429 ? 'Terlalu banyak permintaan. Coba lagi nanti.' : null;
  }, []);
  const updatePassword = useCallback(async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    return error ? error.message : null;
  }, []);

  const value = useMemo<AuthState>(() => ({
    session, profile, authError,
    loading: !sessionReady || profileLoading || (!!userId && !profile && !authError),
    signIn, signInWithGoogle, signOut, sendPasswordReset, updatePassword, clearAuthError: () => setAuthError(null)
  }), [session, profile, authError, sessionReady, profileLoading, userId, signIn, signInWithGoogle, signOut, sendPasswordReset, updatePassword]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
