/**
 * auth.js - JWT Authentication Middleware
 * 
 * What it does:
 * 1. Checks incoming HTTP requests for an "Authorization: Bearer <JWT>" header
 * 2. Verifies the cryptographic token with Supabase Auth
 * 3. Injects the authenticated user data into req.user so downstream routes know who called them
 * 4. Rejects unauthenticated requests with a 401 Unauthorized status
 */

const { supabaseAdmin } = require('../lib/supabaseAdmin');

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Unauthorized: Missing or invalid Authorization header. Expected format: Bearer <token>'
      });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: 'Unauthorized: Missing token string.' });
    }

    // Verify token with Supabase Auth
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({
        error: 'Unauthorized: Invalid or expired session token.',
        details: error?.message
      });
    }

    // Attach user to request object
    req.user = user;
    next();
  } catch (err) {
    console.error('[Auth Middleware] Verification error:', err);
    return res.status(500).json({ error: 'Internal authentication server error.' });
  }
}

module.exports = { requireAuth };
