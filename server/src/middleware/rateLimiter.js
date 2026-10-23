/**
 * rateLimiter.js - Submission Rate Limiting Middleware
 * 
 * What it does:
 * 1. Restricts how frequently a user can submit or run code (e.g. 1 submit per 5 seconds)
 * 2. Prevents abuse, spam, and denial-of-service against the cloud execution sandbox
 * 3. Returns HTTP 429 (Too Many Requests) when limits are exceeded
 */

const rateLimit = require('express-rate-limit');

// Rate limiter for executing sample tests (/api/run): max 10 runs per minute
const runRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20,
  message: {
    error: 'Too many code run requests. Please wait a few seconds before testing again.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Strict rate limiter for full judging (/api/submit): max 1 submit per 5 seconds
const submitRateLimiter = rateLimit({
  windowMs: 5 * 1000, // 5 seconds
  max: 1,
  message: {
    error: 'Submission cooldown active. You can only submit once every 5 seconds.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = {
  runRateLimiter,
  submitRateLimiter
};
