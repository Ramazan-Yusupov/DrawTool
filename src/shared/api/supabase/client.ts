import type { SupabaseClient } from "@supabase/supabase-js";
import { ENV } from "@/shared/config";
import type { Database } from "./database.types";

export const isSupabaseConfigured = Boolean(
  ENV.supabaseUrl && ENV.supabasePublishableKey,
);

let clientPromise: Promise<SupabaseClient<Database> | null> | undefined;

export function getSupabaseClient() {
  if (!isSupabaseConfigured) return Promise.resolve(null);

  clientPromise ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient<Database>(ENV.supabaseUrl, ENV.supabasePublishableKey, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
      },
    }),
  );

  return clientPromise;
}
