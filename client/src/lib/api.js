/**
 * api.js - Authenticated API Client for Express Backend
 * 
 * What it does:
 * 1. Automatically grabs the current user's JWT from Supabase session
 * 2. Attaches the "Authorization: Bearer <token>" header to requests
 * 3. Handles errors and returns parsed JSON responses
 */

import { supabase } from './supabaseClient';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

export async function apiRequest(endpoint, options = {}) {
  // Get active session token
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }

  return data;
}
