import { createClient, SupabaseClient } from "@supabase/supabase-js";

let clientInstance: SupabaseClient | null = null;

const DEFAULT_SUPABASE_URL = "https://cvqotovqlnqrctttpdjx.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_QbtZ2m4OJkXXs3ENFEHKug_IWBkmexK";

function getEnvUrl(): string {
  return (
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    DEFAULT_SUPABASE_URL
  );
}

function getEnvKey(): string {
  return (
    process.env.SUPABASE_ANON_KEY?.trim() ||
    process.env.SUPABASE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    DEFAULT_SUPABASE_ANON_KEY
  );
}

export function getSupabaseClient(): SupabaseClient | null {
  const url = getEnvUrl();
  const anonKey = getEnvKey();

  if (!url || !anonKey) {
    return null;
  }

  if (!clientInstance) {
    clientInstance = createClient(url, anonKey, {
      auth: { persistSession: false },
    });
  }

  return clientInstance;
}

export function isSupabaseConfigured(): boolean {
  const url = getEnvUrl();
  const anonKey = getEnvKey();
  return Boolean(url && anonKey && !url.includes("your-project"));
}
