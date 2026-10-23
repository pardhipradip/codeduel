/**
 * questionRoutes.js - Problem Catalog API Endpoints
 * 
 * Endpoints:
 * - GET /api/questions     -> List all available challenges (safe, no secret tests)
 * - GET /api/questions/:id -> Fetch question details with sample test case
 */

const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { supabaseAdmin } = require('../lib/supabaseAdmin');

// GET /api/questions - List all questions
router.get('/', requireAuth, async (req, res) => {
  try {
    const { data: questions, error } = await supabaseAdmin
      .from('questions')
      .select('id, title, statement, difficulty, tags, time_limit_ms, memory_limit_mb, created_at')
      .order('difficulty', { ascending: true });

    if (error) {
      throw error;
    }

    return res.status(200).json({ questions });
  } catch (error) {
    console.error('[GET /api/questions] Error:', error.message);
    return res.status(500).json({ error: 'Failed to fetch questions.' });
  }
});

// GET /api/questions/:id - Get specific question + sample test case
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;

    // Fetch question
    const { data: question, error: qError } = await supabaseAdmin
      .from('questions')
      .select('*')
      .eq('id', id)
      .single();

    if (qError || !question) {
      return res.status(404).json({ error: 'Question not found.' });
    }

    // Fetch ONLY sample test cases (never hidden or benchmark!)
    const { data: sampleTests, error: tError } = await supabaseAdmin
      .from('test_cases')
      .select('id, input, expected_output, type')
      .eq('question_id', id)
      .eq('type', 'sample');

    return res.status(200).json({
      question,
      sampleTests: sampleTests || []
    });
  } catch (error) {
    console.error('[GET /api/questions/:id] Error:', error.message);
    return res.status(500).json({ error: 'Failed to fetch question details.' });
  }
});

module.exports = router;
