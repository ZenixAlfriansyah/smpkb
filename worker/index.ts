import { Hono } from 'hono';
import type { AppEnv } from './env';
import { ApiError } from './lib/http';
import { requireAuth } from './middleware/auth';
import { rateLimit } from './middleware/rateLimit';
import { authRoutes } from './routes/auth';
import { profileRoutes } from './routes/profile';
import { dashboardRoutes } from './routes/dashboard';
import { vehicleRoutes } from './routes/vehicles';
import { inspectionRoutes } from './routes/inspections';
import { reportRoutes } from './routes/reports';
import { userRoutes } from './routes/users';

const app = new Hono<AppEnv>();

app.use('/api/*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'same-origin');
  c.header('Cache-Control', 'no-store');
});
app.use('/api/*', rateLimit('global', 240, 60_000));

app.get('/api/health', (c) => c.json({ ok: true, data: { status: 'up' } }));
app.route('/api/auth', authRoutes);

// Semua rute di bawah wajib sesi valid; role diperiksa per-rute.
app.use('/api/*', requireAuth);
app.route('/api/profile', profileRoutes);
app.route('/api/dashboard', dashboardRoutes);
app.route('/api/vehicles', vehicleRoutes);
app.route('/api/inspections', inspectionRoutes);
app.route('/api/reports', reportRoutes);
app.route('/api/admin/users', userRoutes);

app.notFound((c) => c.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' } }, 404));
app.onError((err, c) => {
  if (err instanceof ApiError) {
    return c.json({ ok: false, error: { code: err.code, message: err.message, ...(err.fields ? { fields: err.fields } : {}) } }, err.status as 400);
  }
  console.error('Unhandled', err);
  return c.json({ ok: false, error: { code: 'INTERNAL', message: 'Terjadi kesalahan pada server.' } }, 500);
});

export default app;
