import { createClient, SupabaseClient } from "@supabase/supabase-js";

let clientInstance: SupabaseClient | null = null;

function getEnvUrl(): string | undefined {
  return process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
}

function getEnvKey(): string | undefined {
  return (
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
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
