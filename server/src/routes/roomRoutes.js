/**
 * roomRoutes.js - Multiplayer Room HTTP API
 */

const express = require('express');
const router = express.Router();
const { requireAuth, requireAdmin } = require('../middleware/auth');
const {
  createRoom,
  joinRoom,
  getRoomDetails,
  toggleReady,
  startMatch,
  endMatch,
  kickPlayer,
  getLiveLeaderboard,
  recordViolation,
  createContest,
  getContests,
  joinContest,
  abortStudentExam,
  cancelStudent,
  getRoomViolations
} = require('../services/roomService');
const { finalizeMatch, getRoomResults } = require('../services/rankingService');
const { supabaseAdmin } = require('../lib/supabaseAdmin');

// POST /api/rooms - Create Room
router.post('/', requireAuth, async (req, res) => {
  try {
    const room = await createRoom({
      hostId: req.user.id,
      ...req.body
    });
    return res.status(201).json({ success: true, room });
  } catch (err) {
    console.error('[POST /api/rooms] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// POST /api/rooms/join - Join Room by 6-character code
router.post('/join', requireAuth, async (req, res) => {
  try {
    const { code, role } = req.body;
    if (!code) {
      return res.status(400).json({ error: 'Room code is required.' });
    }

    const result = await joinRoom({
      userId: req.user.id,
      code,
      role: role || 'player'
    });

    return res.status(200).json(result);
  } catch (err) {
    console.error('[POST /api/rooms/join] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// GET /api/rooms/public - List available public rooms
router.get('/public', requireAuth, async (req, res) => {
  try {
    const { data: rooms, error } = await supabaseAdmin
      .from('rooms')
      .select('id, code, language, max_players, criteria, status, duration_min, started_at, anti_cheat, created_at, host:users!rooms_host_id_fkey(username, rating)')
      .eq('is_public', true)
      .in('status', ['waiting', 'live'])
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) throw error;

    // Filter out expired matches or ended matches
    const activeRooms = [];
    for (const room of (rooms || [])) {
      if (room.status === 'live' && room.started_at) {
        const start = new Date(room.started_at).getTime();
        const durationMs = (room.duration_min || 30) * 60 * 1000;
        if (Date.now() > start + durationMs) {
          // Auto-mark expired room as finished in DB so it doesn't linger
          await supabaseAdmin.from('rooms').update({ status: 'finished' }).eq('id', room.id);
          continue;
        }
      }
      activeRooms.push(room);
    }

    // Fetch player counts
    const roomsWithCounts = await Promise.all(
      activeRooms.map(async (room) => {
        const { count } = await supabaseAdmin
          .from('room_members')
          .select('user_id', { count: 'exact', head: true })
          .eq('room_id', room.id)
          .eq('role', 'player');

        return {
          ...room,
          playerCount: count || 0
        };
      })
    );

    return res.status(200).json({ rooms: roomsWithCounts });
  } catch (err) {
    console.error('[GET /api/rooms/public] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch public rooms.' });
  }
});

// POST /api/rooms/contest - Admin hosts a scheduled contest & notifies all students
router.post('/contest', requireAuth, requireAdmin, async (req, res) => {
  try {
    const contest = await createContest({
      hostId: req.user.id,
      ...req.body
    });
    return res.status(201).json({ success: true, contest });
  } catch (err) {
    console.error('[POST /api/rooms/contest] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// GET /api/rooms/contests - Fetch all upcoming, live, and ended contests
router.get('/contests', requireAuth, async (req, res) => {
  try {
    const contests = await getContests({ userId: req.user.id });
    return res.status(200).json({ contests });
  } catch (err) {
    console.error('[GET /api/rooms/contests] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch contests.' });
  }
});

// POST /api/rooms/contest/:id/join - Student joins contest (first 5 min entry window)
router.post('/contest/:id/join', requireAuth, async (req, res) => {
  try {
    const result = await joinContest({
      userId: req.user.id,
      roomId: req.params.id
    });
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    console.error('[POST /api/rooms/contest/:id/join] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// GET /api/rooms/:code - Fetch room details
router.get('/:code', requireAuth, async (req, res) => {
  try {
    const room = await getRoomDetails(req.params.code);
    return res.status(200).json({ room });
  } catch (err) {
    console.error('[GET /api/rooms/:code] Error:', err.message);
    return res.status(404).json({ error: err.message });
  }
});

// POST /api/rooms/:id/ready - Toggle ready status
router.post('/:id/ready', requireAuth, async (req, res) => {
  try {
    const { ready } = req.body;
    const member = await toggleReady({
      userId: req.user.id,
      roomId: req.params.id,
      ready: typeof ready === 'boolean' ? ready : true
    });
    return res.status(200).json({ success: true, member });
  } catch (err) {
    console.error('[POST /api/rooms/:id/ready] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// POST /api/rooms/:id/start - Host starts match
router.post('/:id/start', requireAuth, async (req, res) => {
  try {
    const room = await startMatch({
      hostId: req.user.id,
      roomId: req.params.id
    });
    return res.status(200).json({ success: true, room });
  } catch (err) {
    console.error('[POST /api/rooms/:id/start] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// GET /api/rooms/:id/leaderboard - Get current live standings
router.get('/:id/leaderboard', requireAuth, async (req, res) => {
  try {
    const standings = await getLiveLeaderboard(req.params.id);
    return res.status(200).json({ leaderboard: standings });
  } catch (err) {
    console.error('[GET /api/rooms/:id/leaderboard] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// POST /api/rooms/:id/end - Host ends match early
router.post('/:id/end', requireAuth, async (req, res) => {
  try {
    const room = await endMatch({
      hostId: req.user.id,
      roomId: req.params.id
    });
    return res.status(200).json({ success: true, room });
  } catch (err) {
    console.error('[POST /api/rooms/:id/end] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// POST /api/rooms/:id/kick - Host removes player
router.post('/:id/kick', requireAuth, async (req, res) => {
  try {
    const { targetUserId } = req.body;
    await kickPlayer({
      hostId: req.user.id,
      roomId: req.params.id,
      targetUserId
    });
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('[POST /api/rooms/:id/kick] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// POST /api/rooms/:id/finalize - Compute final ranks, Elo changes, and badges
router.post('/:id/finalize', requireAuth, async (req, res) => {
  try {
    const results = await finalizeMatch(req.params.id);
    return res.status(200).json({ success: true, ...results });
  } catch (err) {
    console.error('[POST /api/rooms/:id/finalize] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// GET /api/rooms/:code/results - Fetch persistent results for room
router.get('/:code/results', requireAuth, async (req, res) => {
  try {
    const data = await getRoomResults(req.params.code);
    return res.status(200).json(data);
  } catch (err) {
    console.error('[GET /api/rooms/:code/results] Error:', err.message);
    return res.status(404).json({ error: err.message });
  }
});

// POST /api/rooms/:id/violation - Record player anti-cheat infraction
router.post('/:id/violation', requireAuth, async (req, res) => {
  try {
    const { type, durationMs } = req.body;
    if (!type) {
      return res.status(400).json({ error: 'Violation type is required.' });
    }

    const result = await recordViolation({
      roomId: req.params.id,
      userId: req.user.id,
      type,
      durationMs: durationMs || 0
    });

    return res.status(200).json(result);
  } catch (err) {
    console.error('[POST /api/rooms/:id/violation] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// GET /api/rooms/:id/violations - Admin inspects all students' tab-switch counts
router.get('/:id/violations', requireAuth, requireAdmin, async (req, res) => {
  try {
    const students = await getRoomViolations(req.params.id);
    return res.status(200).json({ students });
  } catch (err) {
    console.error('[GET /api/rooms/:id/violations] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// POST /api/rooms/:id/abort-exam - Student voluntarily ends/aborts their exam
router.post('/:id/abort-exam', requireAuth, async (req, res) => {
  try {
    const result = await abortStudentExam({
      userId: req.user.id,
      roomId: req.params.id
    });
    return res.status(200).json(result);
  } catch (err) {
    console.error('[POST /api/rooms/:id/abort-exam] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// POST /api/rooms/:id/cancel-student - Admin cancels a specific student's test
router.post('/:id/cancel-student', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { targetUserId } = req.body;
    if (!targetUserId) {
      return res.status(400).json({ error: 'targetUserId is required.' });
    }
    const result = await cancelStudent({
      hostId: req.user.id,
      roomId: req.params.id,
      targetUserId
    });
    return res.status(200).json(result);
  } catch (err) {
    console.error('[POST /api/rooms/:id/cancel-student] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// POST /api/rooms/:id/rematch - Host creates instant rematch room with same rules
router.post('/:id/rematch', requireAuth, async (req, res) => {
  try {
    const { data: oldRoom } = await supabaseAdmin
      .from('rooms')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (!oldRoom) throw new Error('Original room not found.');

    // Fetch linked questions
    const { data: questions } = await supabaseAdmin
      .from('room_questions')
      .select('question_id')
      .eq('room_id', oldRoom.id);

    // Create fresh room
    const newRoom = await createRoom({
      hostId: req.user.id,
      language: oldRoom.language,
      maxPlayers: oldRoom.max_players,
      criteria: oldRoom.criteria,
      durationMin: oldRoom.duration_min,
      isPublic: oldRoom.is_public,
      questionIds: (questions || []).map(q => q.question_id),
      antiCheat: oldRoom.anti_cheat,
      maxViolations: oldRoom.max_violations,
      violationAction: oldRoom.violation_action,
      requireFullscreen: oldRoom.require_fullscreen,
      blockPaste: oldRoom.block_paste,
      penaltySeconds: oldRoom.penalty_seconds
    });

    return res.status(201).json({ success: true, newRoom });
  } catch (err) {
    console.error('[POST /api/rooms/:id/rematch] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

module.exports = router;
