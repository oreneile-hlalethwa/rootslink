import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseReady = Boolean(url && anonKey);

if (!supabaseReady) {
  // Without these the app still loads, but log in and sign up won't work
  console.error(
    "RootsLink: missing Supabase settings. Create frontend/.env with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then restart npm run dev."
  );
}

// Placeholder values stop createClient from crashing the whole app when .env is missing
export const supabase = createClient(
  url || "https://missing-settings.supabase.co",
  anonKey || "missing-anon-key"
);