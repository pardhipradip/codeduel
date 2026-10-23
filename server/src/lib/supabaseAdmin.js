/**
 * supabaseAdmin.js - Server-side Supabase Client with Service Role Privileges
 * 
 * What it does:
 * 1. Uses the secret SUPABASE_SERVICE_ROLE_KEY to connect to Supabase
 * 2. Bypasses Row Level Security (RLS) safely on the server
 * 3. Allows backend to read hidden and benchmark test cases that client browsers cannot see
 */

const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');

dotenv.config();

const supabaseUrl = (process.env.SUPABASE_URL || '')
  .replace(/\/rest\/v1\/?$/i, '')
  .replace(/\/+$/, '')
  .trim();

const supabaseServiceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.warn(
    '[CodeDuel Server] Warning: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing in server/.env'
  );
}

const supabaseAdmin = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseServiceRoleKey || 'placeholder-key',
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  }
);

module.exports = { supabaseAdmin };
