import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "./config";

/**
 * Server-only Supabase client using SUPABASE_SERVICE_ROLE_KEY.
 * Used exclusively by token-authorized server routes (e.g., Recruiter Resume Book
 * PDF & ZIP streaming from the private `resumes` bucket) after verifying the token.
 */
export function createServiceRoleClient() {
  const config = getSupabaseConfig();
  const serviceKey =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!config || !serviceKey) return null;

  return createClient(config.url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
