import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { configMissing } from '@/lib/supabase';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute, SplashScreen } from '@/components/layout/ProtectedRoute';
import Login from '@/pages/auth/Login';
import Register from '@/pages/auth/Register';
import { ForgotPassword, ResetPassword } from '@/pages/auth/Recovery';
import AuthCallback from '@/pages/auth/AuthCallback';
import Dashboard from '@/pages/Dashboard';
import Registration from '@/pages/Registration';
import Vehicles from '@/pages/Vehicles';
import NotFound from '@/pages/NotFound';

const Inspections = lazy(() => import('@/pages/Inspections'));
const Reports = lazy(() => import('@/pages/Reports'));
const Users = lazy(() => import('@/pages/Users'));

export default function App() {
  if (configMissing) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="card max-w-md p-6 text-sm"><p className="font-bold text-bad-700">Konfigurasi belum lengkap</p>
          <p className="mt-2 text-ink-soft">Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> (lihat <code>.env.example</code>) lalu build ulang.</p></div>
      </div>
    );
  }
  return (
    <Suspense fallback={<SplashScreen />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/auth/callback" element={<AuthCallback />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/kendaraan" element={<Vehicles />} />
            <Route element={<ProtectedRoute roles={['user', 'admin']} />}>
              <Route path="/pendaftaran" element={<Registration />} />
              <Route path="/pendaftaran/:id/edit" element={<Registration />} />
            </Route>
            <Route element={<ProtectedRoute roles={['admin', 'penguji']} />}>
              <Route path="/hasil-pengujian" element={<Inspections />} />
              <Route path="/laporan" element={<Reports />} />
            </Route>
            <Route element={<ProtectedRoute roles={['admin']} />}><Route path="/pengguna" element={<Users />} /></Route>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
