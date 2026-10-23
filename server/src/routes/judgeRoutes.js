/**
 * judgeRoutes.js - Code Execution API Endpoints
 * 
 * Endpoints:
 * - POST /api/run    -> Test code against sample test case only
 * - POST /api/submit -> Full judging across all test cases + benchmark
 */

const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { runRateLimiter, submitRateLimiter } = require('../middleware/rateLimiter');
const { runSample, submitSolution } = require('../services/submissionService');

// POST /api/run - Run sample tests only
router.post('/run', requireAuth, runRateLimiter, async (req, res) => {
  try {
    const { questionId, sourceCode, language } = req.body;

    if (!questionId || !sourceCode || !language) {
      return res.status(400).json({
        error: 'Missing required parameters: questionId, sourceCode, and language are all required.'
      });
    }

    const result = await runSample({ questionId, sourceCode, language });
    return res.status(200).json(result);
  } catch (error) {
    console.error('[POST /api/run] Error:', error.message);
    return res.status(500).json({ error: error.message || 'Execution error.' });
  }
});

// POST /api/submit - Full judging
router.post('/submit', requireAuth, submitRateLimiter, async (req, res) => {
  try {
    const { questionId, sourceCode, language, roomId } = req.body;

    if (!questionId || !sourceCode || !language) {
      return res.status(400).json({
        error: 'Missing required parameters: questionId, sourceCode, and language are all required.'
      });
    }

    const result = await submitSolution({
      userId: req.user.id,
      roomId: roomId || null,
      questionId,
      sourceCode,
      language
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error('[POST /api/submit] Error:', error.message);
    return res.status(500).json({ error: error.message || 'Judging failed.' });
  }
});

module.exports = router;
