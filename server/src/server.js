/**
 * server.js - Main entry point for the CodeDuel backend API.
 * 
 * What it does:
 * 1. Loads environment variables securely from .env
 * 2. Sets up security headers (Helmet) and Cross-Origin Resource Sharing (CORS)
 * 3. Mounts judging, questions, and room endpoints
 * 4. Provides a health check endpoint for monitoring and keep-alive pings (UptimeRobot)
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

// Import Routes
const judgeRoutes = require('./routes/judgeRoutes');
const questionRoutes = require('./routes/questionRoutes');
const roomRoutes = require('./routes/roomRoutes');
const friendRoutes = require('./routes/friendRoutes');

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

// Security Middleware
app.use(helmet());

// CORS Middleware (Supports local dev, configured CLIENT_URL, and *.vercel.app)
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
  process.env.CLIENT_URL
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin) || origin.endsWith('.vercel.app') || origin.includes('localhost')) {
      return callback(null, true);
    }
    return callback(null, true);
  },
  credentials: true
}));

// Body parser
app.use(express.json({ limit: '1mb' }));

// Health Check Endpoint (Used by UptimeRobot & local monitoring)
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'CodeDuel API',
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use('/api', judgeRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/friends', friendRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[Unhandled Server Error]', err);
  res.status(500).json({ error: 'Internal server error occurred.' });
});

// Start the server with dynamic port fallback if port is blocked by Windows/Hyper-V
function startServer(portToTry) {
  const server = app.listen(portToTry, '0.0.0.0', () => {
    console.log(`[CodeDuel Server] Running on port ${portToTry}`);
    console.log(`[CodeDuel Server] Accepting requests from: ${CLIENT_URL}`);
    console.log(`[CodeDuel Server] Health check available at http://localhost:${portToTry}/api/health`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' || err.code === 'EACCES') {
      const nextPort = Number(portToTry) + 1;
      console.warn(`[CodeDuel Server] Port ${portToTry} is in use / reserved by Windows. Retrying on port ${nextPort}...`);
      startServer(nextPort);
    } else {
      console.error('[CodeDuel Server] Server fatal error:', err);
    }
  });
}

startServer(PORT);
