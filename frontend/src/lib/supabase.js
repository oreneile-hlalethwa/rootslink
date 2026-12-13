import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseReady = Boolean(url && anonKey);

if (!supabaseReady) {
  console.error(
    "RootsLink: Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in frontend/.env."
  );
}

export const supabase = supabaseReady
  ? createClient(url, anonKey)
  : null;