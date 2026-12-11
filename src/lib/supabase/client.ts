import { createBrowserClient } from '@supabase/ssr';

export function getSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('CyberBench authentication is not configured.');
  }

  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}
