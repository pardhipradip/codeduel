/**
 * server.js - Main entry point for the CodeDuel backend API.
 * 
 * What it does:
 * 1. Loads environment variables securely from .env
 * 2. Sets up security headers (Helmet) and Cross-Origin Resource Sharing (CORS)
 * 3. Provides a health check endpoint for monitoring and keep-alive pings (UptimeRobot)
 * 4. Starts the Express web server on the configured PORT
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const dotenv = require('dotenv');

// Load environment variables from .env file
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

// Security Middleware: Helmet sets secure HTTP response headers
app.use(helmet());

// CORS Middleware: Restricts access to only our frontend client
app.use(cors({
  origin: CLIENT_URL,
  credentials: true
}));

// Body parser: Allows the server to read incoming JSON in request bodies
app.use(express.json({ limit: '1mb' }));

// Health Check Endpoint (Used by UptimeRobot & local testing)
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'CodeDuel API',
    timestamp: new Date().toISOString()
  });
});

// Start the server
app.listen(PORT, () => {
  console.log(`[CodeDuel Server] Running on port ${PORT}`);
  console.log(`[CodeDuel Server] Accepting requests from: ${CLIENT_URL}`);
  console.log(`[CodeDuel Server] Health check available at http://localhost:${PORT}/api/health`);
});
