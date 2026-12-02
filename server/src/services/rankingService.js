/**
 * rankingService.js - Final Match Ranking, Pairwise Elo Engine & Badge System
 * 
 * What it does:
 * 1. Computes final standings (Tests Passed -> Efficiency -> Time Taken)
 * 2. Implements standard Elo rating algorithm (K-factor = 32, pairwise)
 * 3. Updates users' ratings, victories, and defeats in Supabase
 * 4. Checks and awards badges (First Win, Speed Demon, Efficiency King)
 * 5. Saves immutable match records to the results table
 */

const { supabaseAdmin } = require('../lib/supabaseAdmin');
const { getLiveLeaderboard } = require('./roomService');

/**
 * Standard pairwise Elo calculation for N players
 */
function calculateEloChanges(players) {
  const n = players.length;
  if (n <= 1) return { [players[0]?.userId]: 0 };

  const K = 32;
  const changes = {};

  players.forEach(p => {
    changes[p.userId] = 0;
  });

  // Compare every pair of players (i, j)
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const pA = players[i];
      const pB = players[j];

      const rA = pA.rating || 1000;
      const rB = pB.rating || 1000;

      // Expected scores
      const expectedA = 1 / (1 + Math.pow(10, (rB - rA) / 400));
      const expectedB = 1 / (1 + Math.pow(10, (rA - rB) / 400));

      // Actual scores based on rank (lower rank number = better)
      let actualA, actualB;
      if (pA.rank < pB.rank) {
        actualA = 1;
        actualB = 0;
      } else if (pA.rank > pB.rank) {
        actualA = 0;
        actualB = 1;
      } else {
        actualA = 0.5;
        actualB = 0.5;
      }

      // Delta for this pair
      const deltaA = (K / (n - 1)) * (actualA - expectedA);
      const deltaB = (K / (n - 1)) * (actualB - expectedB);

      changes[pA.userId] += deltaA;
      changes[pB.userId] += deltaB;
    }
  }

  // Round changes to nearest integer
  const roundedChanges = {};
  for (const userId in changes) {
    roundedChanges[userId] = Math.round(changes[userId]);
  }
  return roundedChanges;
}

/**
 * Finalize match: compute ranks, Elo changes, badges, and persist results
 */
const finalizingRooms = new Set();

async function finalizeMatch(roomId) {
  if (finalizingRooms.has(roomId)) {
    const standings = await getLiveLeaderboard(roomId);
    return { standings, eloChanges: {}, alreadyFinalized: true };
  }

  finalizingRooms.add(roomId);
  try {
    // 1. Fetch room details
    const { data: room, error: roomError } = await supabaseAdmin
      .from('rooms')
      .select('*')
      .eq('id', roomId)
      .single();

    if (roomError || !room) {
      throw new Error('Room not found.');
    }

    // Check if already finalized to avoid double-updating Elo/Wins
    const { data: existingResults } = await supabaseAdmin
      .from('results')
      .select('id')
      .eq('room_id', roomId)
      .limit(1);

    if (existingResults && existingResults.length > 0) {
      if (room.status !== 'finished') {
        await supabaseAdmin.from('rooms').update({ status: 'finished' }).eq('id', roomId);
      }
      const standings = await getLiveLeaderboard(roomId);
      return { standings, eloChanges: {}, alreadyFinalized: true };
    }

    // Atomically claim room transition so concurrent callers cannot double-finalize
    if (room.status !== 'finished') {
      const { data: claimedRoom } = await supabaseAdmin
        .from('rooms')
        .update({ status: 'finished', ended_at: new Date().toISOString() })
        .eq('id', roomId)
        .neq('status', 'finished')
        .select('id')
        .maybeSingle();

      if (!claimedRoom) {
        const standings = await getLiveLeaderboard(roomId);
        return { standings, eloChanges: {}, alreadyFinalized: true };
      }
    }

  // 2. Compute final standings from submissions
  const standings = await getLiveLeaderboard(roomId);
  if (standings.length === 0) {
    return { standings: [], eloChanges: {} };
  }

  // 3. Compute Elo rating changes
  const eloChanges = calculateEloChanges(standings);

  // 4. Update each player in the database
  const resultsToInsert = [];
  const achievementsToAward = [];

  for (const player of standings) {
    const isAbortedOrDisqualified = Boolean(player.disqualified);
    // Any student who aborted/ended exam early or was disqualified gets reduced marks (-16 penalty)
    const delta = isAbortedOrDisqualified
      ? Math.min(eloChanges[player.userId] || 0, -16)
      : (eloChanges[player.userId] || 0);
    const isWinner =
      !isAbortedOrDisqualified &&
      player.rank === 1 &&
      (player.testsPassed > 0 || standings.length > 1);

    // Fetch current user stats
    const { data: currentUser } = await supabaseAdmin
      .from('users')
      .select('rating, wins, losses')
      .eq('id', player.userId)
      .single();

    const currentRating = currentUser?.rating || 1000;
    const currentWins = currentUser?.wins || 0;
    const currentLosses = currentUser?.losses || 0;

    const newRating = Math.max(100, currentRating + delta);
    const newWins = isWinner ? currentWins + 1 : currentWins;
    const newLosses = isAbortedOrDisqualified || (!isWinner && player.rank > 1)
      ? currentLosses + 1
      : currentLosses;

    // Update users table
    await supabaseAdmin
      .from('users')
      .update({
        rating: newRating,
        wins: newWins,
        losses: newLosses
      })
      .eq('id', player.userId);

    // Prepare row for results table
    resultsToInsert.push({
      room_id: room.id,
      user_id: player.userId,
      rank: player.rank,
      tests_passed: player.testsPassed,
      efficiency: player.efficiencyScore < 9000 ? player.efficiencyScore : 0,
      finish_time: player.finishTimeSec < 900000 ? player.finishTimeSec : 0,
      violations: player.violationCount || 0,
      penalty_ms: 0,
      rating_change: delta
    });

    // Check Badge: "First Win"
    if (isWinner) {
      achievementsToAward.push({
        user_id: player.userId,
        badge: 'First Win'
      });
    }

    // Check Badge: "Speed Demon" (Solved all test cases under 3 minutes = 180s)
    if (!player.disqualified && player.testsPassed >= 1 && player.testsPassed === player.totalTests && player.finishTimeSec <= 180 && player.finishTimeSec >= 0) {
      achievementsToAward.push({
        user_id: player.userId,
        badge: 'Speed Demon'
      });
    }

    // Check Badge: "Efficiency Master"
    if (!player.disqualified && player.efficiencyScore > 0 && player.efficiencyScore <= 20) {
      achievementsToAward.push({
        user_id: player.userId,
        badge: 'Efficiency Master'
      });
    }
  }

  // 5. Insert results into database
  if (resultsToInsert.length > 0) {
    // Delete any existing results for this room to avoid duplicates
    await supabaseAdmin.from('results').delete().eq('room_id', room.id);
    await supabaseAdmin.from('results').insert(resultsToInsert);
  }

  // 6. Award achievements
  if (achievementsToAward.length > 0) {
    for (const ach of achievementsToAward) {
      const { data: existing } = await supabaseAdmin
        .from('achievements')
        .select('id')
        .eq('user_id', ach.user_id)
        .eq('badge', ach.badge)
        .single();

      if (!existing) {
        await supabaseAdmin.from('achievements').insert([ach]);
      }
    }
  }

  // 7. Mark room finished & send "Contest Ended" notification to all participants
  await supabaseAdmin
    .from('rooms')
    .update({ status: 'finished' })
    .eq('id', room.id);

  if (room.is_contest && standings.length > 0) {
    const topPlayer = standings[0];
    const winnerText = topPlayer && topPlayer.testsPassed >= 1
      ? ` Winner: ${topPlayer.username} (${topPlayer.testsPassed}/${topPlayer.totalTests} tests).`
      : '';

    const endNotifs = standings.map(p => ({
      user_id: p.userId,
      sender_id: room.host_id,
      type: 'rematch_invite',
      status: 'unread',
      message: `🏁 Contest Ended: "${room.title || room.code}" has finished!${winnerText}`,
      data: {
        subType: 'contest_ended',
        roomId: room.id,
        roomCode: room.code,
        title: room.title || room.code
      }
    }));

    await supabaseAdmin.from('notifications').insert(endNotifs);
  }

  // 7. Update room status to 'finished'
  await supabaseAdmin
    .from('rooms')
    .update({ status: 'finished' })
    .eq('id', room.id);

  return {
    roomId: room.id,
    roomCode: room.code,
    standings: standings.map(s => ({
      ...s,
      ratingChange: eloChanges[s.userId] || 0
    })),
    eloChanges
  };
  } finally {
    finalizingRooms.delete(roomId);
  }
}

/**
 * Fetch results for a finished room (or auto-finalize if ended)
 */
async function getRoomResults(roomCode) {
  const { data: room, error: roomError } = await supabaseAdmin
    .from('rooms')
    .select('id, code, title, is_contest, language, duration_min, status, started_at, scheduled_start, created_at')
    .eq('code', roomCode.toUpperCase())
    .single();

  if (roomError || !room) {
    throw new Error('Room not found.');
  }

  // Fetch results table rows
  let { data: results, error: resError } = await supabaseAdmin
    .from('results')
    .select('*, users(username, rating)')
    .eq('room_id', room.id)
    .order('rank', { ascending: true });

  if (resError) throw resError;

  // If no results persisted yet and room is finished or past end time, finalize now
  const startMs = room.scheduled_start
    ? new Date(room.scheduled_start).getTime()
    : (room.started_at ? new Date(room.started_at).getTime() : 0);
  const endMs = startMs > 0 ? startMs + ((room.duration_min || 30) * 60 * 1000) : 0;
  const isTimeExpired = endMs > 0 && Date.now() >= endMs;

  if ((!results || results.length === 0) && (room.status === 'finished' || isTimeExpired)) {
    await finalizeMatch(room.id);
    const refreshed = await supabaseAdmin
      .from('results')
      .select('*, users(username, rating)')
      .eq('room_id', room.id)
      .order('rank', { ascending: true });
    results = refreshed.data || [];
  }

  // Fallback to live leaderboard if still no persisted rows
  if (!results || results.length === 0) {
    const standings = await getLiveLeaderboard(room.id);
    return {
      room,
      results: standings.map(s => ({
        userId: s.userId,
        username: s.username,
        currentRating: s.rating || 1000,
        rank: s.rank,
        testsPassed: s.testsPassed,
        efficiency: s.efficiencyScore < 9000 ? s.efficiencyScore : 0,
        finishTime: s.finishTimeSec < 900000 ? s.finishTimeSec : 0,
        violations: s.violationCount || 0,
        ratingChange: 0,
        created_at: new Date().toISOString()
      }))
    };
  }

  // Deduplicate results by user_id in case legacy rows exist
  const seenUsers = new Set();
  const uniqueResults = [];
  for (const r of results) {
    if (seenUsers.has(r.user_id)) continue;
    seenUsers.add(r.user_id);
    uniqueResults.push(r);
  }

  return {
    room,
    results: uniqueResults.map(r => ({
      userId: r.user_id,
      username: r.users?.username || 'Duelist',
      currentRating: r.users?.rating || 1000,
      rank: r.rank,
      testsPassed: r.tests_passed,
      efficiency: r.efficiency,
      finishTime: r.finish_time,
      violations: r.violations,
      ratingChange: r.rating_change,
      created_at: r.created_at
    }))
  };
}

module.exports = {
  calculateEloChanges,
  finalizeMatch,
  getRoomResults
};
