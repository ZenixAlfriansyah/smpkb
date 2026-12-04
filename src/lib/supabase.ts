import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const configMissing = !url || !key;

// Hanya anon/publishable key di frontend. Service role key tidak pernah ada di sini.
export const supabase = createClient(url || 'http://localhost', key || 'missing', {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
