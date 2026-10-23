import { createClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Clean the URL: Remove any accidental '/rest/v1' or trailing slashes
const supabaseUrl = rawUrl
  .replace(/\/rest\/v1\/?$/i, '')
  .replace(/\/+$/, '')
  .trim();

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    '[CodeDuel] Supabase URL or Anon Key is missing. Check your client/.env file.'
  );
}

// Create a single Supabase client for interacting with database, auth, and realtime
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key'
);
