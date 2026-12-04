-- =====================================================================
-- SIM-PKB — Skema database awal. Jalankan di Supabase SQL Editor
-- atau lewat `supabase db push`. Idempoten sebagian: jalankan sekali.
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- Util ----------
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- Tabel ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  role text not null default 'user' check (role in ('user','admin','penguji')),
  account_status text not null default 'active' check (account_status in ('active','suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_email_key on public.profiles (lower(email));
create index profiles_role_idx on public.profiles (role);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  nama_pemilik text not null check (char_length(nama_pemilik) between 3 and 100),
  nomor_kendaraan text not null check (nomor_kendaraan ~ '^[A-Z]{1,2} [0-9]{1,4}( [A-Z]{1,3})?$'),
  jenis_kendaraan text not null check (jenis_kendaraan in ('Mobil Penumpang','Mobil Barang','Bus','Truk','Pick Up','Mobil Khusus')),
  merk_tipe text not null check (char_length(merk_tipe) between 2 and 100),
  tahun_kendaraan int not null check (tahun_kendaraan between 1950 and 2100),
  nomor_rangka text not null check (nomor_rangka ~ '^[A-Z0-9]{5,25}$'),
  nomor_mesin text not null check (nomor_mesin ~ '^[A-Z0-9]{3,25}$'),
  jenis_pengujian text not null check (jenis_pengujian in ('Uji Berkala','Uji Pertama','Uji Ulang')),
  tanggal_pendaftaran date not null,
  status text not null default 'Proses' check (status in ('Proses','Lulus','Tidak Lulus')),
  last_inspection_at timestamptz,            -- terisi saat pertama kali diperiksa (mengunci data identitas)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz                      -- soft delete
);
-- Aturan duplikasi:
--  1) Satu nomor polisi tidak boleh punya dua pendaftaran aktif berstatus 'Proses' sekaligus.
--  2) Nomor polisi + jenis pengujian + tanggal yang sama tidak boleh didaftarkan dua kali.
-- Kendaraan yang sama tetap boleh mendaftar lagi (uji berkala / uji ulang) setelah pendaftaran
-- sebelumnya selesai (Lulus / Tidak Lulus).
create unique index vehicles_one_active_proses on public.vehicles (nomor_kendaraan) where status = 'Proses' and deleted_at is null;
create unique index vehicles_same_day_type on public.vehicles (nomor_kendaraan, jenis_pengujian, tanggal_pendaftaran) where deleted_at is null;
create index vehicles_owner_idx on public.vehicles (owner_id) where deleted_at is null;
create index vehicles_status_idx on public.vehicles (status) where deleted_at is null;
create index vehicles_created_idx on public.vehicles (created_at desc);
create index vehicles_tanggal_idx on public.vehicles (tanggal_pendaftaran);
create index vehicles_rangka_idx on public.vehicles (nomor_rangka);

create table public.inspections (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete restrict,
  examiner_id uuid not null references public.profiles(id) on delete restrict,
  tanggal_pengujian date not null,
  status_hasil text not null check (status_hasil in ('Lulus','Tidak Lulus')),
  catatan_penguji text check (char_length(catatan_penguji) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index inspections_vehicle_idx on public.inspections (vehicle_id, tanggal_pengujian desc, created_at desc);
create index inspections_examiner_idx on public.inspections (examiner_id);

create table public.inspection_checks (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid not null unique references public.inspections(id) on delete cascade,
  lampu text not null check (lampu in ('memenuhi','tidak_memenuhi')),
  pengereman text not null check (pengereman in ('memenuhi','tidak_memenuhi')),
  ban_roda text not null check (ban_roda in ('memenuhi','tidak_memenuhi')),
  emisi_gas_buang text not null check (emisi_gas_buang in ('memenuhi','tidak_memenuhi')),
  dimensi text not null check (dimensi in ('memenuhi','tidak_memenuhi')),
  komponen_lain text not null check (komponen_lain in ('memenuhi','tidak_memenuhi')),
  created_at timestamptz not null default now()
);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id uuid,
  description text,
  created_at timestamptz not null default now()
);
create index activity_user_idx on public.activity_logs (user_id, created_at desc);
create index activity_created_idx on public.activity_logs (created_at desc);

create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger vehicles_updated before update on public.vehicles for each row execute function public.set_updated_at();
create trigger inspections_updated before update on public.inspections for each row execute function public.set_updated_at();

-- ---------- Riwayat pemeriksaan bersifat append-only ----------
create or replace function public.block_history_mutation() returns trigger language plpgsql as $$
begin raise exception 'Riwayat pemeriksaan tidak dapat diubah atau dihapus.'; end $$;
create trigger inspections_immutable before update or delete on public.inspections for each row execute function public.block_history_mutation();
create trigger inspection_checks_immutable before update or delete on public.inspection_checks for each row execute function public.block_history_mutation();

-- ---------- Pengunci data identitas setelah ada hasil pengujian ----------
create or replace function public.guard_vehicle_update() returns trigger language plpgsql as $$
begin
  -- auth.uid() null = service role / SQL editor (operasi tepercaya dari backend)
  if auth.uid() is not null and old.last_inspection_at is not null then
    if new.nomor_kendaraan is distinct from old.nomor_kendaraan
       or new.nomor_rangka is distinct from old.nomor_rangka
       or new.jenis_pengujian is distinct from old.jenis_pengujian
       or new.tahun_kendaraan is distinct from old.tahun_kendaraan
       or new.tanggal_pendaftaran is distinct from old.tanggal_pendaftaran then
      raise exception 'Data identitas kendaraan terkunci karena sudah memiliki hasil pengujian.';
    end if;
  end if;
  return new;
end $$;
create trigger vehicles_guard before update on public.vehicles for each row execute function public.guard_vehicle_update();

-- ---------- Registrasi: hanya Gmail, role awal selalu 'user' ----------
create or replace function public.enforce_gmail() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email is null or lower(new.email) !~ '^[a-z0-9._%+-]+@gmail\.com$' then
    raise exception 'Hanya email Gmail (@gmail.com) yang diperbolehkan.';
  end if;
  return new;
end $$;
drop trigger if exists enforce_gmail_trg on auth.users;
create trigger enforce_gmail_trg before insert on auth.users for each row execute function public.enforce_gmail();

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (new.id,
          coalesce(nullif(new.raw_user_meta_data->>'full_name',''), nullif(new.raw_user_meta_data->>'name',''), split_part(new.email,'@',1)),
          lower(new.email), 'user')            -- role TIDAK pernah dibaca dari input pengguna
  on conflict (id) do nothing;
  insert into public.activity_logs (user_id, action, entity_type, entity_id, description)
  values (new.id, 'register', 'profile', new.id, 'Registrasi akun baru: ' || lower(new.email));
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- Fungsi bantu RLS ----------
create or replace function public.current_user_role() returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and account_status = 'active'
$$;

-- ---------- Statistik (security invoker => RLS tetap berlaku) ----------
create or replace function public.vehicle_stats(p_from date default null, p_to date default null)
returns jsonb language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'total', count(*),
    'proses', count(*) filter (where status = 'Proses'),
    'lulus', count(*) filter (where status = 'Lulus'),
    'tidak_lulus', count(*) filter (where status = 'Tidak Lulus'),
    'uji_berkala', count(*) filter (where jenis_pengujian = 'Uji Berkala'),
    'uji_pertama', count(*) filter (where jenis_pengujian = 'Uji Pertama'),
    'uji_ulang', count(*) filter (where jenis_pengujian = 'Uji Ulang'))
  from public.vehicles
  where deleted_at is null
    and (p_from is null or tanggal_pendaftaran >= p_from)
    and (p_to is null or tanggal_pendaftaran <= p_to)
$$;

-- ---------- Simpan hasil pengujian secara atomik (hanya service role) ----------
create or replace function public.submit_inspection(p_vehicle_id uuid, p_examiner_id uuid, p_checks jsonb, p_catatan text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_keys text[] := array['lampu','pengereman','ban_roda','emisi_gas_buang','dimensi','komponen_lain'];
  k text; v_all_ok boolean := true; v_result text; v_id uuid; v_date date := (now() at time zone 'Asia/Jakarta')::date;
  v_plate text;
begin
  select nomor_kendaraan into v_plate from public.vehicles where id = p_vehicle_id and deleted_at is null for update;
  if not found then raise exception 'Kendaraan tidak ditemukan.' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.profiles where id = p_examiner_id and role = 'penguji' and account_status = 'active') then
    raise exception 'Hanya penguji aktif yang dapat menyimpan hasil.' using errcode = '42501';
  end if;
  foreach k in array v_keys loop
    if coalesce(p_checks->>k,'') not in ('memenuhi','tidak_memenuhi') then
      raise exception 'Komponen % belum diisi dengan benar.', k using errcode = '22023';
    end if;
    if p_checks->>k = 'tidak_memenuhi' then v_all_ok := false; end if;
  end loop;
  v_result := case when v_all_ok then 'Lulus' else 'Tidak Lulus' end;

  insert into public.inspections (vehicle_id, examiner_id, tanggal_pengujian, status_hasil, catatan_penguji)
  values (p_vehicle_id, p_examiner_id, v_date, v_result, nullif(trim(coalesce(p_catatan,'')),'')) returning id into v_id;
  insert into public.inspection_checks (inspection_id, lampu, pengereman, ban_roda, emisi_gas_buang, dimensi, komponen_lain)
  values (v_id, p_checks->>'lampu', p_checks->>'pengereman', p_checks->>'ban_roda', p_checks->>'emisi_gas_buang', p_checks->>'dimensi', p_checks->>'komponen_lain');

  update public.vehicles set status = v_result, last_inspection_at = coalesce(last_inspection_at, now()) where id = p_vehicle_id;
  insert into public.activity_logs (user_id, action, entity_type, entity_id, description)
  values (p_examiner_id, 'inspection', 'inspection', v_id, 'Pemeriksaan ' || v_plate || ': ' || v_result);
  return jsonb_build_object('inspection_id', v_id, 'status_hasil', v_result, 'tanggal_pengujian', v_date);
end $$;
revoke all on function public.submit_inspection(uuid, uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.submit_inspection(uuid, uuid, jsonb, text) to service_role;
grant execute on function public.vehicle_stats(date, date) to authenticated;

-- ---------- Hak akses tabel ----------
revoke all on all tables in schema public from anon;
revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;           -- role/status HANYA lewat backend
revoke insert, update, delete on public.vehicles from authenticated;
grant insert (owner_id, nama_pemilik, nomor_kendaraan, jenis_kendaraan, merk_tipe, tahun_kendaraan, nomor_rangka, nomor_mesin, jenis_pengujian, tanggal_pendaftaran) on public.vehicles to authenticated;
grant update (nama_pemilik, nomor_kendaraan, jenis_kendaraan, merk_tipe, tahun_kendaraan, nomor_rangka, nomor_mesin, jenis_pengujian, tanggal_pendaftaran) on public.vehicles to authenticated;
revoke insert, update, delete on public.inspections, public.inspection_checks, public.activity_logs from authenticated;

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.inspections enable row level security;
alter table public.inspection_checks enable row level security;
alter table public.activity_logs enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.current_user_role() = 'admin');
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy vehicles_select on public.vehicles for select to authenticated
  using (deleted_at is null and (owner_id = auth.uid() and public.current_user_role() is not null
         or public.current_user_role() in ('admin','penguji')));
create policy vehicles_insert on public.vehicles for insert to authenticated
  with check (owner_id = auth.uid() and public.current_user_role() in ('user','admin'));
create policy vehicles_update on public.vehicles for update to authenticated
  using (deleted_at is null and (public.current_user_role() = 'admin'
         or (owner_id = auth.uid() and last_inspection_at is null and public.current_user_role() = 'user')))
  with check (public.current_user_role() = 'admin' or owner_id = auth.uid());

create policy inspections_select on public.inspections for select to authenticated
  using (public.current_user_role() in ('admin','penguji'));
create policy inspection_checks_select on public.inspection_checks for select to authenticated
  using (public.current_user_role() in ('admin','penguji'));

create policy activity_select on public.activity_logs for select to authenticated
  using (user_id = auth.uid() or public.current_user_role() = 'admin');
-- Tidak ada policy INSERT/UPDATE/DELETE untuk inspections, checks, activity_logs:
-- penulisan hanya oleh backend (service role) melalui fungsi/endpoint yang memeriksa role.
