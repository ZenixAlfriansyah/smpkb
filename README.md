# SIM-PKB
**Sistem Digitalisasi Pendaftaran dan Pelayanan Pengujian Kendaraan Bermotor**

React + Vite + TypeScript + Tailwind (frontend) · Cloudflare Workers + Hono (API) · Supabase PostgreSQL/Auth/RLS · Google OAuth · Cloudflare Turnstile.

## 1. Arsitektur singkat
```
Browser ──(Bearer JWT)──▶ Cloudflare Worker  /api/*   ──▶ Supabase (RLS aktif)
   │                         ├─ validasi JWT (Supabase Auth) + ambil role dari tabel profiles
   │                         ├─ validasi input (zod, dibagi dengan frontend)
   │                         └─ Turnstile Siteverify saat registrasi
   └─ /* (SPA) disajikan dari static assets Worker, fallback ke index.html
```
- Frontend hanya memegang **anon/publishable key**. `SUPABASE_SERVICE_ROLE_KEY` dan `TURNSTILE_SECRET_KEY` hanya ada sebagai **Worker Secret**.
- Role tidak pernah dipercaya dari klien: Worker membaca `profiles.role`, RLS di database memeriksa ulang.
- Pembacaan data memakai JWT pengguna (RLS berlaku). Service role dipakai hanya setelah otorisasi diperiksa di kode: soft-delete, log aktivitas, ubah role, `submit_inspection`.

## 2. Hak akses
| Fitur | Pemohon | Admin | Penguji |
|---|---|---|---|
| Dashboard | milik sendiri | semua | semua |
| Pendaftaran / edit / hapus | milik sendiri (selama belum diuji) | ✔ | ✘ |
| Data Kendaraan | milik sendiri | semua | semua (baca) |
| Hasil Pengujian — riwayat | ✘ (403 di API) | ✔ | ✔ |
| Hasil Pengujian — simpan hasil | ✘ | ✘ (baca saja) | ✔ |
| Laporan | ✘ | ✔ | ✔ |
| Manajemen Pengguna | ✘ | ✔ | ✘ |

## 3. Menjalankan lokal
Prasyarat: Node 20+, npm, akun Supabase, akun Cloudflare.
```bash
npm install
cp .env.example .env            # isi VITE_* (frontend)
cp .dev.vars.example .dev.vars  # isi secret Worker (lokal)
npm run build                   # wrangler membutuhkan folder dist/
npm run dev                     # vite :5173 (proxy /api) + wrangler dev :8787
```
Buka http://localhost:5173. Kunci uji Turnstile: site key `1x00000000000000000000AA`, secret `1x0000000000000000000000000000000AA` (selalu lolos).

## 4. Supabase
1. Buat project, catat **Project URL**, **anon/publishable key**, **service_role key** (Settings → API).
2. **Database**: SQL Editor → jalankan seluruh `supabase/migrations/0001_init.sql` (atau `supabase db push`).
3. **Auth → Providers → Email**: aktifkan *Confirm email*; *Minimum password length* ≥ 8.
4. **Auth → URL Configuration**: Site URL = URL aplikasi; Redirect URLs: `https://DOMAIN/auth/callback`, `https://DOMAIN/login`, `https://DOMAIN/reset-password` (+ varian `http://localhost:5173/...`).
5. Trigger database otomatis menolak email non-Gmail, membuat `profiles` dengan role `user`, dan mencatat registrasi.

## 5. Google OAuth
1. Google Cloud Console → Credentials → *OAuth client ID* (Web application).
2. Authorized redirect URI: `https://<PROJECT-REF>.supabase.co/auth/v1/callback`.
3. Salin Client ID & Secret ke Supabase → Auth → Providers → Google (secret hanya di dashboard Supabase).
4. Akun Google non-@gmail.com ditolak trigger database; pengguna dikembalikan ke login dengan pesan.

## 6. Cloudflare Turnstile
Dashboard → Turnstile → *Add widget*. **Site key** → `VITE_TURNSTILE_SITE_KEY`; **Secret key** → Worker Secret `TURNSTILE_SECRET_KEY`. Token diverifikasi Worker via `siteverify`; token kedaluwarsa/dipakai ulang ditolak.

## 7. Environment variables
| Nama | Di mana | Sifat |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_TURNSTILE_SITE_KEY` | `.env` / build var CI | publik |
| `VITE_LOGO_URL`, `VITE_INSTANSI_NAME`, `VITE_INSTANSI_UNIT` | `.env` | publik, opsional |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SITE_URL` | `wrangler.toml [vars]` | publik |
| `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY` | **Worker Secret** | **rahasia** |

**Ganti logo**: taruh berkas di `public/logo/`, set `VITE_LOGO_URL` atau edit `src/config/site.ts`.

## 8. Deploy (Wrangler)
```bash
npx wrangler login
# edit wrangler.toml: SUPABASE_URL, SUPABASE_ANON_KEY, SITE_URL
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put TURNSTILE_SECRET_KEY
VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... VITE_TURNSTILE_SITE_KEY=... npm run deploy
```
Refresh di `/dashboard` atau `/kendaraan` tidak 404 (`not_found_handling = "single-page-application"`, hanya `/api/*` yang dijalankan Worker lebih dulu). Domain kustom: aktifkan blok `[[routes]]` di `wrangler.toml`.

## 9. GitHub
```bash
git init && git add . && git commit -m "SIM-PKB" && git remote add origin <url> && git push -u origin main
```
A) **Workers Builds** (Dashboard → Workers → proyek → Settings → Builds): build `npm run build`, deploy `npx wrangler deploy`, isi build variables `VITE_*`.
B) **GitHub Actions** (`.github/workflows/deploy.yml`): isi secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_TURNSTILE_SITE_KEY`. `.env` dan `.dev.vars` sudah di `.gitignore`.

## 10. Admin pertama & role Penguji
1. Daftar/login sekali dengan Gmail calon Admin.
2. SQL Editor: `update public.profiles set role = 'admin' where email = 'admin.anda@gmail.com';` lalu login ulang.
3. Admin → menu **Pengguna** → ubah role akun menjadi **Penguji** (tercatat di `activity_logs`).

## 11. Backup database
- Dashboard → Database → Backups (harian otomatis pada paket berbayar).
- Manual: `pg_dump "postgresql://postgres:<PASSWORD>@db.<REF>.supabase.co:5432/postgres" --schema=public -Fc -f backup.dump` atau `supabase db dump`. Simpan terpisah dan uji pemulihan berkala.

## 12. Aturan bisnis
- **Duplikasi**: satu nomor polisi tidak boleh punya dua pendaftaran aktif berstatus *Proses*; nomor polisi + jenis pengujian + tanggal yang sama ditolak. Pendaftaran uji berkala/ulang diizinkan setelah yang sebelumnya selesai (API + unique index DB).
- **Tanggal pendaftaran**: pemohon hari ini s.d. +90 hari; Admin boleh tanggal lampau. Ubah di `registrationDateRange` (`shared/validation.ts`) sesuai ketentuan instansi.
- **Penguncian**: setelah ada hasil, nomor polisi, rangka, tahun, jenis pengujian, dan tanggal terkunci (API + trigger DB); pemohon tak bisa edit/hapus.
- **Hasil** dihitung di database dari enam komponen. Riwayat append-only; pemeriksaan ulang menambah baris baru. Hapus = soft delete.

## 13. Pengujian
`npm test`, `npm run typecheck`, `npm run build`. Jalankan checklist E2E manual setelah Supabase/Google/Turnstile dikonfigurasi.

## 14. Batasan
- Supabase mengizinkan `signUp` langsung dengan anon key (publik). Trigger DB tetap memaksa Gmail dan role `user`, tetapi **Turnstile hanya menjaga jalur registrasi lewat aplikasi**. Mengaktifkan *Auth → Attack Protection → CAPTCHA* menutup jalur langsung, tetapi token yang sama tak bisa diverifikasi dua kali; pilih salah satu sesuai kebijakan instansi.
- Rate limit Worker bersifat per-isolate (best effort). Tambahkan **Cloudflare WAF Rate Limiting** untuk `/api/*` dan `/api/auth/register`.
