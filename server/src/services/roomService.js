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

  // Fetch self_aborted flags from violations
  const { data: abortRows } = await supabaseAdmin
    .from('violations')
    .select('user_id')
    .eq('room_id', room.id)
    .eq('type', 'self_aborted');

  const selfAbortedSet = new Set((abortRows || []).map(a => a.user_id));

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
      selfAborted: selfAbortedSet.has(m.user_id),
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

  const startTime = room.scheduled_start
    ? new Date(room.scheduled_start).getTime()
    : (room.started_at ? new Date(room.started_at).getTime() : Date.now());

  // Find best submission per player
  const leaderboard = (members || []).map((m) => {
    const allUserSubs = (submissions || []).filter(s => s.user_id === m.user_id);
    // Prefer submissions that passed the sample run test
    const validSubs = allUserSubs.filter(s => s.verdict !== 'Sample Failed' && s.tests_passed >= 1);
    const userSubmissions = validSubs.length > 0 ? validSubs : allUserSubs;

    // Sort submissions: Highest tests passed, then earliest submission (if contest), then lowest efficiency
    userSubmissions.sort((a, b) => {
      if (b.tests_passed !== a.tests_passed) return b.tests_passed - a.tests_passed;
      if (room.is_contest) {
        const timeDiff = new Date(a.submitted_at).getTime() - new Date(b.submitted_at).getTime();
        if (timeDiff !== 0) return timeDiff;
        return a.efficiency_score - b.efficiency_score;
      }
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
  // 2. Valid submissions (>= 1 test passed & sample passed) rank above invalid/0 passed
  // 3. For contests: Tests Passed (DESC) -> Less Time Taken (ASC) -> Efficiency (ASC)
  leaderboard.sort((a, b) => {
    if (a.disqualified && !b.disqualified) return 1;
    if (!a.disqualified && b.disqualified) return -1;

    const aHasPassed = a.testsPassed >= 1 && a.verdict !== 'Sample Failed';
    const bHasPassed = b.testsPassed >= 1 && b.verdict !== 'Sample Failed';
    if (aHasPassed && !bHasPassed) return -1;
    if (!aHasPassed && bHasPassed) return 1;

    if (b.testsPassed !== a.testsPassed) {
      return b.testsPassed - a.testsPassed;
    }
    if (room.is_contest) {
      if (a.finishTimeSec !== b.finishTimeSec) {
        return a.finishTimeSec - b.finishTimeSec;
      }
      return a.efficiencyScore - b.efficiencyScore;
    }
    if (a.efficiencyScore !== b.efficiencyScore) {
      return a.efficiencyScore - b.efficiencyScore;
    }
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

/**
 * Admin hosts a scheduled contest and notifies all student accounts
 */
async function createContest({
  hostId,
  title,
  scheduledStart,
  durationMin = 30,
  entryWindowMin = 5,
  language = 'any',
  questionIds = [],
  antiCheat = true,
  maxViolations = 3,
  violationAction = 'disqualify',
  requireFullscreen = false,
  blockPaste = true,
  penaltySeconds = 60
}) {
  if (!title || !title.trim()) {
    throw new Error('Contest title is required.');
  }
  if (!scheduledStart) {
    throw new Error('Scheduled start date & time is required.');
  }

  const startDate = new Date(scheduledStart);
  if (isNaN(startDate.getTime())) {
    throw new Error('Invalid start date & time.');
  }

  // Generate unique 6-character code
  let code = '';
  let isUnique = false;
  while (!isUnique) {
    code = generateRoomCode();
    const { data: existing } = await supabaseAdmin
      .from('rooms')
      .select('id')
      .eq('code', code)
      .single();
    if (!existing) isUnique = true;
  }

  // Determine initial status (live if start time is right now or slightly past, else waiting)
  const now = Date.now();
  const isAlreadyStarted = now >= startDate.getTime();

  const { data: room, error: roomError } = await supabaseAdmin
    .from('rooms')
    .insert([{
      code,
      host_id: hostId,
      title: title.trim(),
      is_contest: true,
      scheduled_start: startDate.toISOString(),
      entry_window_min: entryWindowMin,
      started_at: isAlreadyStarted ? startDate.toISOString() : null,
      language,
      max_players: 500,
      criteria: ['tests', 'time', 'efficiency'],
      duration_min: parseInt(durationMin) || 30,
      is_public: true,
      status: isAlreadyStarted ? 'live' : 'waiting',
      anti_cheat: !!antiCheat,
      max_violations: parseInt(maxViolations) || 3,
      violation_action: violationAction,
      require_fullscreen: !!antiCheat && !!requireFullscreen,
      block_paste: !!antiCheat && !!blockPaste,
      penalty_seconds: parseInt(penaltySeconds) || 60
    }])
    .select('*')
    .single();

  if (roomError) {
    throw new Error(`Failed to create contest: ${roomError.message}`);
  }

  // Link selected question(s)
  let targetQuestionIds = questionIds;
  if (!targetQuestionIds || targetQuestionIds.length === 0) {
    const { data: qs } = await supabaseAdmin.from('questions').select('id').limit(1);
    if (qs && qs.length > 0) targetQuestionIds = [qs[0].id];
  }

  if (targetQuestionIds && targetQuestionIds.length > 0) {
    const roomQuestions = targetQuestionIds.map((qId, idx) => ({
      room_id: room.id,
      question_id: qId,
      order_no: idx + 1
    }));
    await supabaseAdmin.from('room_questions').insert(roomQuestions);
  }

  // Notify ALL registered students in public.users
  const { data: students } = await supabaseAdmin
    .from('users')
    .select('id')
    .eq('role', 'student')
    .neq('id', hostId);

  if (students && students.length > 0) {
    const formattedStart = startDate.toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short'
    });

    const notifications = students.map(s => ({
      user_id: s.id,
      sender_id: hostId,
      type: 'rematch_invite',
      status: 'unread',
      message: `🏆 New Contest: "${title.trim()}" starts on ${formattedStart} (${durationMin} mins)`,
      data: {
        subType: 'contest_invite',
        roomId: room.id,
        roomCode: room.code,
        title: title.trim(),
        scheduledStart: startDate.toISOString(),
        durationMin: parseInt(durationMin) || 30
      }
    }));

    const { error: notifError } = await supabaseAdmin
      .from('notifications')
      .insert(notifications);

    if (notifError) {
      console.error('[createContest] Notification broadcast error:', notifError.message);
    }
  }

  return room;
}

/**
 * Compute total joined players and currently active (in-exam) players for a contest.
 * A player is no longer active if they are disqualified/aborted OR passed all test cases.
 */
async function getContestActivityCounts(roomId) {
  const { data: members } = await supabaseAdmin
    .from('room_members')
    .select('user_id, disqualified')
    .eq('room_id', roomId)
    .eq('role', 'player');

  const { data: subs } = await supabaseAdmin
    .from('submissions')
    .select('user_id, verdict, tests_passed, total_tests')
    .eq('room_id', roomId);

  const passedAllSet = new Set(
    (subs || [])
      .filter((s) => s.verdict === 'Accepted' && s.total_tests > 0 && s.tests_passed >= s.total_tests)
      .map((s) => s.user_id)
  );

  const playerList = members || [];
  const activeCount = playerList.filter(
    (m) => !m.disqualified && !passedAllSet.has(m.user_id)
  ).length;

  return {
    members: playerList,
    participantCount: playerList.length,
    activeCount
  };
}

/**
 * If a contest's 5-minute entry window has passed and 0 active students remain,
 * finalize it immediately.
 */
async function checkAndAutoFinalizeContest(roomId) {
  const { data: room } = await supabaseAdmin
    .from('rooms')
    .select('*')
    .eq('id', roomId)
    .eq('is_contest', true)
    .single();

  if (!room || room.status === 'finished') return false;

  const now = Date.now();
  const startMs = room.scheduled_start
    ? new Date(room.scheduled_start).getTime()
    : new Date(room.created_at).getTime();
  const entryWindowMs = (room.entry_window_min || 5) * 60 * 1000;
  const durationMs = (room.duration_min || 30) * 60 * 1000;
  const entryCloseMs = startMs + entryWindowMs;
  const endMs = startMs + durationMs;

  const { activeCount } = await getContestActivityCounts(roomId);
  if (now >= endMs || (now > entryCloseMs && activeCount === 0)) {
    const { finalizeMatch } = require('./rankingService');
    try {
      await finalizeMatch(roomId);
    } catch (e) {
      await supabaseAdmin
        .from('rooms')
        .update({ status: 'finished', ended_at: new Date().toISOString() })
        .eq('id', roomId);
    }
    return true;
  }
  return false;
}

/**
 * Fetch all contests with auto-status transitions and 5-minute entry window state
 */
async function getContests({ userId }) {
  const { data: contests, error } = await supabaseAdmin
    .from('rooms')
    .select('*, host:users!rooms_host_id_fkey(username)')
    .eq('is_contest', true)
    .order('scheduled_start', { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch contests: ${error.message}`);
  }

  const now = Date.now();
  const { finalizeMatch } = require('./rankingService');

  const enriched = await Promise.all((contests || []).map(async (c) => {
    const startMs = c.scheduled_start ? new Date(c.scheduled_start).getTime() : new Date(c.created_at).getTime();
    const durationMs = (c.duration_min || 30) * 60 * 1000;
    const entryWindowMs = (c.entry_window_min || 5) * 60 * 1000;
    const endMs = startMs + durationMs;
    const entryCloseMs = startMs + entryWindowMs;

    // Fetch participant count, active in-exam count & check if current user joined / ended exam
    const { members, participantCount, activeCount } = await getContestActivityCounts(c.id);
    const myMember = members.find(m => m.user_id === userId);
    const hasJoined = Boolean(myMember);
    const hasEndedExam = Boolean(myMember?.disqualified);

    let currentStatus = c.status;

    // Auto-transition waiting -> live
    if (currentStatus === 'waiting' && now >= startMs && now < endMs) {
      currentStatus = 'live';
      await supabaseAdmin
        .from('rooms')
        .update({ status: 'live', started_at: new Date(startMs).toISOString() })
        .eq('id', c.id);
    }

    // Auto-finish contest after 5-minute entry window if NO active students remain giving the exam, OR at endMs
    const noActiveStudentsAfterEntry = now > entryCloseMs && activeCount === 0;
    if (currentStatus !== 'finished' && (now >= endMs || noActiveStudentsAfterEntry)) {
      currentStatus = 'finished';
      try {
        await finalizeMatch(c.id);
      } catch (e) {
        await supabaseAdmin
          .from('rooms')
          .update({ status: 'finished', ended_at: new Date().toISOString() })
          .eq('id', c.id);
      }
    }

    // Fetch contest question title
    const { data: rq } = await supabaseAdmin
      .from('room_questions')
      .select('questions(title, difficulty)')
      .eq('room_id', c.id)
      .limit(1);

    const question = rq?.[0]?.questions || null;

    // If finished, fetch rank #1 winner
    let winner = null;
    if (currentStatus === 'finished') {
      const { data: topResult } = await supabaseAdmin
        .from('results')
        .select('rank, tests_passed, finish_time, users(username)')
        .eq('room_id', c.id)
        .eq('rank', 1)
        .limit(1);

      if (topResult && topResult.length > 0 && topResult[0].tests_passed >= 1) {
        winner = {
          username: topResult[0].users?.username || 'Winner',
          testsPassed: topResult[0].tests_passed,
          totalTests: 3,
          finishTimeSec: topResult[0].finish_time
        };
      }
    }

    return {
      ...c,
      status: currentStatus,
      participantCount,
      hasJoined,
      hasEndedExam,
      questionTitle: question?.title || 'Coding Challenge',
      questionDifficulty: question?.difficulty || 'Easy',
      entryOpen: currentStatus === 'live' && now >= startMs && now <= entryCloseMs,
      entryClosesAt: new Date(entryCloseMs).toISOString(),
      endsAt: new Date(endMs).toISOString(),
      autoAbortedNoParticipants: currentStatus === 'finished' && participantCount === 0 && now > entryCloseMs,
      winner
    };
  }));

  return enriched;
}

/**
 * Student joins a contest (enforces first 5-minute entry window)
 */
async function joinContest({ userId, roomId }) {
  const { data: contest, error } = await supabaseAdmin
    .from('rooms')
    .select('*')
    .eq('id', roomId)
    .eq('is_contest', true)
    .single();

  if (error || !contest) {
    throw new Error('Contest not found.');
  }

  const now = Date.now();
  const startMs = contest.scheduled_start ? new Date(contest.scheduled_start).getTime() : new Date(contest.created_at).getTime();
  const durationMs = (contest.duration_min || 30) * 60 * 1000;
  const entryWindowMs = (contest.entry_window_min || 5) * 60 * 1000;
  const endMs = startMs + durationMs;
  const entryCloseMs = startMs + entryWindowMs;

  if (contest.status === 'finished' || now >= endMs) {
    throw new Error('This contest has already ended.');
  }

  if (now < startMs) {
    throw new Error('This contest has not started yet.');
  }

  // Single-entry enforcement: student cannot re-enter once joined or aborted
  const { data: existing } = await supabaseAdmin
    .from('room_members')
    .select('*')
    .eq('room_id', contest.id)
    .eq('user_id', userId)
    .single();

  if (existing) {
    if (existing.disqualified) {
      throw new Error('You have already ended or been disqualified from this contest and cannot re-enter.');
    }
    throw new Error('Single-entry rule: You have already entered this contest once and cannot re-enter.');
  }

  // Enforce 5-minute entry window for new entrants
  if (now > entryCloseMs) {
    throw new Error(`Entry window closed! Students can only join within the first ${contest.entry_window_min || 5} minutes of the contest.`);
  }

  // Ensure room status is live
  if (contest.status !== 'live') {
    await supabaseAdmin
      .from('rooms')
      .update({ status: 'live', started_at: new Date(startMs).toISOString() })
      .eq('id', contest.id);
  }

  const { data: member, error: joinErr } = await supabaseAdmin
    .from('room_members')
    .insert([{
      room_id: contest.id,
      user_id: userId,
      role: 'player',
      ready: true
    }])
    .select('*')
    .single();

  if (joinErr) {
    throw new Error(`Failed to join contest: ${joinErr.message}`);
  }

  return { room: contest, member };
}

/**
 * Student voluntarily ends/aborts their own exam (cannot re-enter, receives reduced marks)
 */
async function abortStudentExam({ userId, roomId }) {
  const { data: room } = await supabaseAdmin
    .from('rooms')
    .select('id, code')
    .eq('id', roomId)
    .single();

  if (!room) {
    throw new Error('Contest not found.');
  }

  const { data: updated, error } = await supabaseAdmin
    .from('room_members')
    .update({ disqualified: true })
    .eq('room_id', roomId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error || !updated) {
    throw new Error('Failed to end exam.');
  }

  // Record self_aborted marker in violations table (ignore if constraint rejects custom type)
  try {
    await supabaseAdmin
      .from('violations')
      .insert([{
        room_id: roomId,
        user_id: userId,
        type: 'self_aborted',
        duration_ms: 0
      }]);
  } catch (e) {
    // Ignore if DB check constraint restricts type enum
  }

  const contestAutoEnded = await checkAndAutoFinalizeContest(roomId);

  return { success: true, roomCode: room.code, userId, selfAborted: true, contestAutoEnded };
}

/**
 * Admin manually cancels a student's contest/match due to tab switching / violations
 */
async function cancelStudent({ hostId, roomId, targetUserId }) {
  const { data: room } = await supabaseAdmin
    .from('rooms')
    .select('id, code, host_id')
    .eq('id', roomId)
    .single();

  if (!room) {
    throw new Error('Room or contest not found.');
  }

  const { data: updated, error } = await supabaseAdmin
    .from('room_members')
    .update({ disqualified: true })
    .eq('room_id', roomId)
    .eq('user_id', targetUserId)
    .select('*')
    .single();

  if (error || !updated) {
    throw new Error('Failed to cancel student test.');
  }

  const contestAutoEnded = await checkAndAutoFinalizeContest(roomId);

  return { success: true, roomCode: room.code, targetUserId, disqualified: true, contestAutoEnded };
}

/**
 * Admin inspects all students' tab-switching / violation counts in a contest
 */
async function getRoomViolations(roomId) {
  const { data: members, error } = await supabaseAdmin
    .from('room_members')
    .select('user_id, role, violation_count, disqualified, users(username, email)')
    .eq('room_id', roomId)
    .eq('role', 'player');

  if (error) throw new Error('Failed to load student violations.');

  const { data: logs } = await supabaseAdmin
    .from('violations')
    .select('user_id, type, occurred_at, duration_ms')
    .eq('room_id', roomId)
    .order('occurred_at', { ascending: false });

  return (members || []).map((m) => ({
    userId: m.user_id,
    username: m.users?.username || 'Student',
    email: m.users?.email || '',
    violationCount: m.violation_count || 0,
    disqualified: !!m.disqualified,
    logs: (logs || []).filter(l => l.user_id === m.user_id).slice(0, 10)
  }));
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
  recordViolation,
  createContest,
  getContests,
  joinContest,
  abortStudentExam,
  cancelStudent,
  getRoomViolations,
  checkAndAutoFinalizeContest
};
