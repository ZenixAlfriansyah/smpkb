import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { ApiError, ok, parse, readJson } from '../lib/http';
import { registerSchema } from '../../shared/validation';
import { verifyTurnstile } from '../lib/turnstile';
import { anonClient } from '../lib/supabase';
import { rateLimit } from '../middleware/rateLimit';

export const authRoutes = new Hono<AppEnv>();

// Registrasi email+password: validasi server-side, Turnstile Siteverify, lalu Supabase Auth.
// Role TIDAK diterima dari body; trigger database selalu memberi role 'user'.
authRoutes.post('/register', rateLimit('register', 5, 10 * 60_000), async (c) => {
  const body = parse(registerSchema, await readJson(c));

  const human = await verifyTurnstile(c.env.TURNSTILE_SECRET_KEY, body.turnstile_token, c.req.header('CF-Connecting-IP'));
  if (!human) throw new ApiError(400, 'CAPTCHA_FAILED', 'Verifikasi CAPTCHA gagal, kedaluwarsa, atau sudah digunakan. Muat ulang CAPTCHA lalu coba lagi.');

  const { data, error } = await anonClient(c.env).auth.signUp({
    email: body.email.trim().toLowerCase(),
    password: body.password,
    options: { data: { full_name: body.full_name }, emailRedirectTo: `${c.env.SITE_URL}/login` }
  });
  if (error) {
    if (error.code === 'weak_password') throw new ApiError(422, 'WEAK_PASSWORD', 'Password terlalu lemah. Gunakan kombinasi yang lebih kuat.', { password: 'Password terlalu lemah.' });
    if (error.status === 429) throw new ApiError(429, 'RATE_LIMITED', 'Terlalu banyak percobaan pendaftaran. Coba lagi nanti.');
    console.error('signUp failed', error.code, error.message);
    throw new ApiError(400, 'REGISTER_FAILED', 'Pendaftaran akun gagal. Periksa data Anda atau coba lagi.');
  }
  // Supabase menyamarkan email yang sudah terdaftar; respons dibuat seragam agar tidak membocorkan akun.
  return ok(c, { requires_verification: !data.session }, undefined, 201);
});
