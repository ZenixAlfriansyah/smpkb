import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Env } from '../env';

const opts = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
export const anonClient = (env: Env, token?: string): SupabaseClient =>
  createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: opts,
    ...(token ? { global: { headers: { Authorization: `Bearer ${token}` } } } : {})
  });
export const serviceClient = (env: Env): SupabaseClient =>
  createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: opts });

export async function logActivity(
  admin: SupabaseClient, userId: string, action: string, entityType: string, entityId: string | null, description: string
) {
  const { error } = await admin.from('activity_logs').insert({ user_id: userId, action, entity_type: entityType, entity_id: entityId, description });
  if (error) console.error('activity log failed', error.message);
}
