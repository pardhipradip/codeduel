/**
 * roomService.js - Multiplayer Room Management Service
 * 
 * What it does:
 * 1. Generates unique 6-character room codes (e.g. "DUEL9X")
 * 2. Creates rooms with customized match criteria, duration, and anti-cheat rules
 * 3. Handles players and spectators joining, ready status, and room limits
 * 4. Manages match lifecycle (waiting -> live -> finished) with server-authoritative timestamps
 */

const { supabaseAdmin } = require('../lib/supabaseAdmin');

// Generate a random 6-character alphanumeric code (excluding ambiguous characters like 0, O, 1, I)
function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * Create a new room and add the creator as host
 */
async function createRoom({
  hostId,
  language = 'any',
  maxPlayers = 4,
  criteria = ['tests', 'efficiency', 'time'],
  durationMin = 30,
  isPublic = true,
  questionIds = [],
  antiCheat = false,
  maxViolations = 3,
  violationAction = 'disqualify',
  requireFullscreen = false,
  blockPaste = false,
  penaltySeconds = 60
}) {
  // Ensure we have at least one question
  let selectedQuestions = questionIds;
  if (!selectedQuestions || selectedQuestions.length === 0) {
    const { data: randomQ } = await supabaseAdmin
      .from('questions')
      .select('id')
      .limit(1);
    selectedQuestions = randomQ ? [randomQ[0].id] : [];
  }

  // Generate unique code with collision retry
  let code = generateRoomCode();
  let exists = true;
  while (exists) {
    const { data } = await supabaseAdmin.from('rooms').select('id').eq('code', code).single();
    if (!data) exists = false;
    else code = generateRoomCode();
  }

  // 1. Insert room record
  const { data: room, error: roomError } = await supabaseAdmin
    .from('rooms')
    .insert([{
      code,
      host_id: hostId,
      language,
      max_players: Math.min(Math.max(2, parseInt(maxPlayers) || 4), 10),
      criteria,
      status: 'waiting',
      duration_min: Math.max(5, parseInt(durationMin) || 30),
      is_public: isPublic,
      anti_cheat: antiCheat,
      max_violations: maxViolations,
      violation_action: violationAction,
      require_fullscreen: requireFullscreen,
      block_paste: blockPaste,
      penalty_seconds: penaltySeconds
    }])
    .select('*')
    .single();

  if (roomError) {
    throw new Error(`Failed to create room: ${roomError.message}`);
  }

  // 2. Add host as a member with role 'player' and ready = true
  await supabaseAdmin
    .from('room_members')
    .insert([{
      room_id: room.id,
      user_id: hostId,
      role: 'player',
      ready: true
    }]);

  // 3. Link selected questions to room
  if (selectedQuestions.length > 0) {
    const questionLinks = selectedQuestions.map((qId, index) => ({
      room_id: room.id,
      question_id: qId,
      order_no: index + 1
    }));

    await supabaseAdmin.from('room_questions').insert(questionLinks);
  }

  return room;
}

/**
 * Join an existing room by 6-character code
 */
async function joinRoom({ userId, code, role = 'player' }) {
  const upperCode = code.trim().toUpperCase();

  // 1. Fetch room
  const { data: room, error: roomError } = await supabaseAdmin
    .from('rooms')
    .select('*')
    .eq('code', upperCode)
    .single();

  if (roomError || !room) {
    throw new Error('Room not found. Please double-check the 6-character room code.');
  }

  if (room.status === 'finished') {
    throw new Error('This match has already ended.');
  }

  // 2. Check existing membership
  const { data: existingMember } = await supabaseAdmin
    .from('room_members')
    .select('*')
    .eq('room_id', room.id)
    .eq('user_id', userId)
    .single();

  if (existingMember) {
    return { room, member: existingMember };
  }

  // 3. If joining as player, verify player limit
  if (role === 'player') {
    if (room.status === 'live') {
      throw new Error('Match is already in progress. You can only join as a spectator.');
    }

    const { count, error: countError } = await supabaseAdmin
      .from('room_members')
      .select('user_id', { count: 'exact', head: true })
      .eq('room_id', room.id)
      .eq('role', 'player');

    if (!countError && count >= room.max_players) {
      throw new Error(`Room is full (${room.max_players}/${room.max_players} players). You can still join as a spectator.`);
    }
  }

  // 4. Insert new member
  const { data: member, error: memberError } = await supabaseAdmin
    .from('room_members')
    .insert([{
      room_id: room.id,
      user_id: userId,
      role: role === 'spectator' ? 'spectator' : 'player',
      ready: false
    }])
    .select('*')
    .single();

  if (memberError) {
    throw new Error(`Failed to join room: ${memberError.message}`);
  }

  return { room, member };
}

/**
 * Get room details including members and questions
 */
async function getRoomDetails(code) {
  const upperCode = code.trim().toUpperCase();

  const { data: room, error: roomError } = await supabaseAdmin
    .from('rooms')
    .select('*')
    .eq('code', upperCode)
    .single();

  if (roomError || !room) {
    throw new Error('Room not found.');
  }

  // Fetch members with user usernames and ratings
  const { data: members } = await supabaseAdmin
    .from('room_members')
    .select('user_id, role, ready, joined_at, violation_count, disqualified, users(username, rating)')
    .eq('room_id', room.id);

  // Fetch linked questions
  const { data: roomQuestions } = await supabaseAdmin
    .from('room_questions')
    .select('order_no, questions(*)')
    .eq('room_id', room.id)
    .order('order_no');

  return {
    ...room,
    members: (members || []).map(m => ({
      userId: m.user_id,
      username: m.users?.username || 'Duelist',
      rating: m.users?.rating || 1000,
      role: m.role,
      ready: m.ready,
      joinedAt: m.joined_at,
      violationCount: m.violation_count,
      disqualified: m.disqualified,
      isHost: m.user_id === room.host_id
    })),
    questions: (roomQuestions || []).map(rq => rq.questions)
  };
}

/**
 * Toggle member ready status
 */
async function toggleReady({ userId, roomId, ready }) {
  const { data, error } = await supabaseAdmin
    .from('room_members')
    .update({ ready })
    .eq('room_id', roomId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) {
    throw new Error('Failed to update ready state.');
  }
  return data;
}

/**
 * Start match (Sets status to 'live' and stamps server time)
 */
async function startMatch({ hostId, roomId }) {
  const { data: room, error: fetchError } = await supabaseAdmin
    .from('rooms')
    .select('*')
    .eq('id', roomId)
    .single();

  if (fetchError || !room) {
    throw new Error('Room not found.');
  }

  if (room.host_id !== hostId) {
    throw new Error('Only the room host can start the match.');
  }

  if (room.status !== 'waiting') {
    throw new Error(`Cannot start a match that is already ${room.status}.`);
  }

  const { data: updatedRoom, error: updateError } = await supabaseAdmin
    .from('rooms')
    .update({
      status: 'live',
      started_at: new Date().toISOString()
    })
    .eq('id', roomId)
    .select('*')
    .single();

  if (updateError) {
    throw new Error(`Failed to start match: ${updateError.message}`);
  }

  return updatedRoom;
}

/**
 * Host ends match early (status -> finished)
 */
async function endMatch({ hostId, roomId }) {
  const { data: room, error: fetchError } = await supabaseAdmin
    .from('rooms')
    .select('*')
    .eq('id', roomId)
    .single();

  if (fetchError || !room) {
    throw new Error('Room not found.');
  }

  if (room.host_id !== hostId) {
    throw new Error('Only the room host can end the match.');
  }

  const { data: updatedRoom, error } = await supabaseAdmin
    .from('rooms')
    .update({ status: 'finished' })
    .eq('id', roomId)
    .select('*')
    .single();

  if (error) {
    throw new Error('Failed to end match.');
  }

  return updatedRoom;
}

/**
 * Host kicks a player from the room
 */
async function kickPlayer({ hostId, roomId, targetUserId }) {
  const { data: room } = await supabaseAdmin.from('rooms').select('host_id').eq('id', roomId).single();
  if (room?.host_id !== hostId) {
    throw new Error('Only the host can kick players.');
  }
  if (hostId === targetUserId) {
    throw new Error('Host cannot kick themselves.');
  }

  await supabaseAdmin
    .from('room_members')
    .delete()
    .eq('room_id', roomId)
    .eq('user_id', targetUserId);

  return { success: true };
}

/**
 * Compute live leaderboard based on room ranking rules
 */
async function getLiveLeaderboard(roomId) {
  // Fetch room details
  const { data: room } = await supabaseAdmin.from('rooms').select('*').eq('id', roomId).single();
  if (!room) throw new Error('Room not found.');

  // Fetch all players
  const { data: members } = await supabaseAdmin
    .from('room_members')
    .select('user_id, role, violation_count, disqualified, users(username, rating)')
    .eq('room_id', roomId)
    .eq('role', 'player');

  // Fetch all submissions for this room
  const { data: submissions } = await supabaseAdmin
    .from('submissions')
    .select('*')
    .eq('room_id', roomId);

  const startTime = room.started_at ? new Date(room.started_at).getTime() : Date.now();

  // Find best submission per player
  const leaderboard = (members || []).map((m) => {
    const userSubmissions = (submissions || []).filter(s => s.user_id === m.user_id);
    
    // Sort submissions: Highest tests passed, then lowest efficiency score, then earliest submission
    userSubmissions.sort((a, b) => {
      if (b.tests_passed !== a.tests_passed) return b.tests_passed - a.tests_passed;
      if (a.efficiency_score !== b.efficiency_score) return a.efficiency_score - b.efficiency_score;
      return new Date(a.submitted_at).getTime() - new Date(b.submitted_at).getTime();
    });

    const best = userSubmissions[0];
    const submitTime = best ? new Date(best.submitted_at).getTime() : null;
    const finishTimeSec = submitTime ? Math.max(0, Math.round((submitTime - startTime) / 1000)) : 999999;

    return {
      userId: m.user_id,
      username: m.users?.username || 'Duelist',
      rating: m.users?.rating || 1000,
      isHost: m.user_id === room.host_id,
      disqualified: m.disqualified,
      violationCount: m.violation_count || 0,
      testsPassed: best ? best.tests_passed : 0,
      totalTests: best ? best.total_tests : 3,
      efficiencyScore: best ? parseFloat(best.efficiency_score) : 9999,
      finishTimeSec: finishTimeSec,
      verdict: best ? best.verdict : 'Pending'
    };
  });

  // Sort by ranking priority:
  // 1. Disqualified players always rank last
  // 2. 0 tests passed rank below anyone with >= 1 passed test
  // 3. Tests Passed (DESC) -> Efficiency (ASC) -> Time (ASC)
  leaderboard.sort((a, b) => {
    if (a.disqualified && !b.disqualified) return 1;
    if (!a.disqualified && b.disqualified) return -1;

    // Both passed at least 1 test?
    const aHasPassed = a.testsPassed > 0;
    const bHasPassed = b.testsPassed > 0;
    if (aHasPassed && !bHasPassed) return -1;
    if (!aHasPassed && bHasPassed) return 1;

    // Default chain: Tests Passed (more is better)
    if (b.testsPassed !== a.testsPassed) {
      return b.testsPassed - a.testsPassed;
    }
    // Efficiency (lower is better)
    if (a.efficiencyScore !== b.efficiencyScore) {
      return a.efficiencyScore - b.efficiencyScore;
    }
    // Time (earlier is better)
    return a.finishTimeSec - b.finishTimeSec;
  });

  // Assign ranks
  return leaderboard.map((item, index) => ({
    ...item,
    rank: index + 1
  }));
}

/**
 * Record an anti-cheat violation for a player in a room
 */
async function recordViolation({ roomId, userId, type, durationMs = 0 }) {
  // 1. Fetch room details
  const { data: room, error: rErr } = await supabaseAdmin
    .from('rooms')
    .select('id, code, anti_cheat, max_violations, violation_action, penalty_seconds')
    .eq('id', roomId)
    .single();

  if (rErr || !room) {
    throw new Error('Room not found.');
  }

  // If anti-cheat is disabled for this room, do not record
  if (!room.anti_cheat) {
    return { success: true, antiCheatDisabled: true };
  }

  // 2. Insert into violations table
  const { error: vErr } = await supabaseAdmin
    .from('violations')
    .insert([{
      room_id: roomId,
      user_id: userId,
      type,
      duration_ms: Math.round(durationMs)
    }]);

  if (vErr) {
    console.error('[recordViolation] Error inserting violation:', vErr.message);
  }

  // 3. Fetch member record
  const { data: member } = await supabaseAdmin
    .from('room_members')
    .select('violation_count, disqualified, role')
    .eq('room_id', roomId)
    .eq('user_id', userId)
    .single();

  if (!member) {
    throw new Error('Player is not a member of this room.');
  }

  const currentCount = (member.violation_count || 0) + 1;
  const maxAllowed = room.max_violations || 3;
  const isDisqualified = currentCount >= maxAllowed && room.violation_action === 'disqualify';

  // 4. Update member's violation count & status
  await supabaseAdmin
    .from('room_members')
    .update({
      violation_count: currentCount,
      disqualified: isDisqualified || member.disqualified
    })
    .eq('room_id', roomId)
    .eq('user_id', userId);

  return {
    success: true,
    roomCode: room.code,
    violationCount: currentCount,
    maxViolations: maxAllowed,
    disqualified: isDisqualified || member.disqualified,
    action: room.violation_action,
    penaltySeconds: room.penalty_seconds || 60
  };
}

module.exports = {
  createRoom,
  joinRoom,
  getRoomDetails,
  toggleReady,
  startMatch,
  endMatch,
  kickPlayer,
  getLiveLeaderboard,
  recordViolation
};
