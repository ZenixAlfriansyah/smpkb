import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { Role } from '@shared/validation';
import { useAuth } from '@/contexts/AuthContext';
import { Spinner } from '@/components/ui/ui';

export const SplashScreen = () => (
  <div className="flex min-h-screen items-center justify-center bg-surface text-gov-600" role="status" aria-label="Memuat"><Spinner className="h-8 w-8" /></div>
);

/** Rute internal: wajib login; opsional dibatasi role (pemeriksaan sebenarnya tetap di backend + RLS). */
export function ProtectedRoute({ roles }: { roles?: Role[] }) {
  const { session, profile, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <SplashScreen />;
  if (!session || !profile) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (roles && !roles.includes(profile.role)) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
