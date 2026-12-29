import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

// The generated Supabase schema is refreshed from migrations before release.
// Keep this narrow cast here so app code stays isolated from the generated stub.
export const appSupabase = supabase as unknown as SupabaseClient;

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Não foi possível concluir. Tente novamente.";
}
