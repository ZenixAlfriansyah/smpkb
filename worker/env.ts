import type { SupabaseClient } from '@supabase/supabase-js';
import type { Profile } from '../shared/types';

export interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  TURNSTILE_SECRET_KEY: string;
  SITE_URL: string;
  ASSETS: Fetcher;
}
export interface AppEnv {
  Bindings: Env;
  Variables: {
    user: { id: string; email: string };
    profile: Profile;
    /** Client dengan JWT pengguna — RLS berlaku. */
    db: SupabaseClient;
    /** Client service role — hanya setelah otorisasi diperiksa di kode. */
    admin: SupabaseClient;
  };
}
