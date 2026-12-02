/**
 * api.js - Authenticated API Client for Express Backend
 * 
 * What it does:
 * 1. Automatically grabs the current user's JWT from Supabase session
 * 2. Attaches the "Authorization: Bearer <token>" header to requests
 * 3. Handles errors and returns parsed JSON responses
 */

import { supabase } from './supabaseClient';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5001').replace(/\/+$/, '');

export async function apiRequest(endpoint, options = {}) {
  // Get active session token
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (err) {
    // If connection refused on configured port, try alternative port (5001 <-> 5000)
    const alternatePortUrl = API_BASE_URL.includes(':5001')
      ? API_BASE_URL.replace(':5001', ':5000')
      : API_BASE_URL.includes(':5000')
      ? API_BASE_URL.replace(':5000', ':5001')
      : null;

    if (alternatePortUrl) {
      try {
        response = await fetch(`${alternatePortUrl}${endpoint}`, {
          ...options,
          headers,
        });
      } catch (altErr) {
        throw new Error(
          'Backend API is unreachable. Please verify that the backend server is running (npm run dev in /server).'
        );
      }
    } else {
      throw new Error(
        'Backend API is unreachable. Please verify that the backend server is running.'
      );
    }
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }

  return data;
}
