/**
 * friendRoutes.js - Friends & Notification System API
 * 
 * Endpoints:
 * - GET  /api/friends             -> List accepted friends & pending requests
 * - POST /api/friends/request     -> Send friend request
 * - POST /api/friends/respond     -> Accept or reject friend request
 * - GET  /api/notifications       -> List in-app notifications
 * - POST /api/notifications/:id/read -> Mark notification as read
 */

const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { supabaseAdmin } = require('../lib/supabaseAdmin');

// GET /api/friends - List friends and pending requests
router.get('/', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;

    // Fetch friendships where user is sender or receiver
    const { data: friendships, error } = await supabaseAdmin
      .from('friendships')
      .select('*, sender:users!friendships_user_id_fkey(id, username, rating), receiver:users!friendships_friend_id_fkey(id, username, rating)')
      .or(`user_id.eq.${userId},friend_id.eq.${userId}`);

    if (error) throw error;

    const friends = [];
    const pendingRequests = [];

    (friendships || []).forEach(f => {
      const isSender = f.user_id === userId;
      const otherUser = isSender ? f.receiver : f.sender;

      if (f.status === 'accepted') {
        friends.push({
          friendshipId: f.id,
          friend: otherUser,
          since: f.created_at
        });
      } else if (f.status === 'pending') {
        if (!isSender) {
          // Incoming request
          pendingRequests.push({
            friendshipId: f.id,
            from: f.sender,
            created_at: f.created_at
          });
        }
      }
    });

    return res.status(200).json({ friends, pendingRequests });
  } catch (err) {
    console.error('[GET /api/friends] Error:', err.message);
    return res.status(500).json({ error: err.message || 'Failed to fetch friends.' });
  }
});

// POST /api/friends/request - Send friend request
router.post('/request', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { targetUserId } = req.body;

    if (!targetUserId || targetUserId === userId) {
      return res.status(400).json({ error: 'Invalid target user ID.' });
    }

    // Check if friendship already exists
    const { data: existing } = await supabaseAdmin
      .from('friendships')
      .select('*')
      .or(`and(user_id.eq.${userId},friend_id.eq.${targetUserId}),and(user_id.eq.${targetUserId},friend_id.eq.${userId})`)
      .single();

    if (existing) {
      if (existing.status === 'accepted') {
        return res.status(400).json({ error: 'Already friends.' });
      }
      return res.status(400).json({ error: 'Friend request already pending.' });
    }

    // Insert friendship
    const { data: friendship, error } = await supabaseAdmin
      .from('friendships')
      .insert([{
        user_id: userId,
        friend_id: targetUserId,
        status: 'pending'
      }])
      .select('*')
      .single();

    if (error) throw error;

    // Fetch sender username
    const { data: sender } = await supabaseAdmin
      .from('users')
      .select('username')
      .eq('id', userId)
      .single();

    // Create in-app notification for receiver
    await supabaseAdmin
      .from('notifications')
      .insert([{
        user_id: targetUserId,
        sender_id: userId,
        type: 'friend_request',
        message: `${sender?.username || 'Someone'} sent you a friend request!`,
        data: { friendshipId: friendship.id, senderId: userId }
      }]);

    return res.status(201).json({ success: true, friendship });
  } catch (err) {
    console.error('[POST /api/friends/request] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// POST /api/friends/respond - Accept or reject friend request
router.post('/respond', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { friendshipId, action } = req.body; // action: 'accept' | 'reject'

    if (!friendshipId || !['accept', 'reject'].includes(action)) {
      return res.status(400).json({ error: 'Invalid response action.' });
    }

    const newStatus = action === 'accept' ? 'accepted' : 'rejected';

    const { data: updated, error } = await supabaseAdmin
      .from('friendships')
      .update({ status: newStatus })
      .eq('id', friendshipId)
      .eq('friend_id', userId) // Ensure respondent is the receiver
      .select('*')
      .single();

    if (error || !updated) {
      throw new Error('Friend request not found or unauthorized.');
    }

    // Dismiss the receiver's pending friend_request notification
    await supabaseAdmin
      .from('notifications')
      .update({ status: 'read' })
      .eq('user_id', userId)
      .eq('type', 'friend_request')
      .eq('sender_id', updated.user_id);

    // If accepted, notify the original sender
    if (action === 'accept') {
      const { data: receiver } = await supabaseAdmin
        .from('users')
        .select('username')
        .eq('id', userId)
        .single();

      await supabaseAdmin
        .from('notifications')
        .insert([{
          user_id: updated.user_id,
          sender_id: userId,
          type: 'friend_accepted',
          message: `${receiver?.username || 'Your friend'} accepted your friend request!`,
          data: { friendId: userId }
        }]);
    }

    return res.status(200).json({ success: true, status: newStatus });
  } catch (err) {
    console.error('[POST /api/friends/respond] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// GET /api/notifications - List user's notifications with live contest status
router.get('/notifications', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;

    const { data: notifications, error } = await supabaseAdmin
      .from('notifications')
      .select('*, sender:users!notifications_sender_id_fkey(id, username, rating)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) throw error;

    // Fetch live room info for any contest notifications
    const contestRoomIds = [...new Set(
      (notifications || [])
        .filter(n => (n.data?.subType === 'contest_invite' || n.data?.subType === 'contest_ended') && n.data?.roomId)
        .map(n => n.data.roomId)
    )];

    const roomMap = new Map();
    if (contestRoomIds.length > 0) {
      const { data: contestRooms } = await supabaseAdmin
        .from('rooms')
        .select('id, code, title, status, scheduled_start, started_at, duration_min')
        .in('id', contestRoomIds);

      for (const r of (contestRooms || [])) {
        roomMap.set(r.id, r);
      }
    }

    // Track rooms that already have a contest_ended notification (read or unread)
    const roomsWithEndedNotif = new Set(
      (notifications || [])
        .filter(n => n.data?.subType === 'contest_ended' && n.data?.roomId)
        .map(n => n.data.roomId)
    );

    const now = Date.now();
    const activeNotifications = [];
    const seenContestKeys = new Set();

    // Check which friend_request notifications are still pending
    const friendReqIds = (notifications || [])
      .filter(n => n.type === 'friend_request' && n.data?.friendshipId)
      .map(n => n.data.friendshipId);

    const pendingFriendshipSet = new Set();
    if (friendReqIds.length > 0) {
      const { data: pendingRows } = await supabaseAdmin
        .from('friendships')
        .select('id')
        .in('id', friendReqIds)
        .eq('status', 'pending');
      for (const r of (pendingRows || [])) {
        pendingFriendshipSet.add(r.id);
      }
    }

    for (const n of (notifications || [])) {
      const subType = n.data?.subType;

      // Remove dismissed/accepted/viewed notifications
      if (
        (subType === 'contest_ended' ||
          subType === 'contest_invite' ||
          n.type === 'friend_accepted' ||
          n.type === 'friend_request') &&
        n.status === 'read'
      ) {
        continue;
      }

      // Hide friend_request notification if the friendship is no longer pending
      if (n.type === 'friend_request' && n.data?.friendshipId && !pendingFriendshipSet.has(n.data.friendshipId)) {
        continue;
      }

      if ((subType === 'contest_invite' || subType === 'contest_ended') && n.data?.roomId) {
        const dedupeKey = `${subType}:${n.data.roomId}`;
        if (seenContestKeys.has(dedupeKey)) {
          continue;
        }
        seenContestKeys.add(dedupeKey);

        const room = roomMap.get(n.data.roomId);
        if (room) {
          const startMs = room.scheduled_start
            ? new Date(room.scheduled_start).getTime()
            : (room.started_at ? new Date(room.started_at).getTime() : 0);
          const endMs = startMs > 0 ? startMs + ((room.duration_min || 30) * 60 * 1000) : 0;
          const isEnded = room.status === 'finished' || (endMs > 0 && now >= endMs);

          // Avoid duplicate invite + ended cards for the same room
          if (subType === 'contest_invite' && isEnded && roomsWithEndedNotif.has(room.id)) {
            continue;
          }

          activeNotifications.push({
            ...n,
            contestInfo: {
              roomId: room.id,
              roomCode: room.code,
              title: room.title || n.data?.title || `Contest #${room.code}`,
              status: isEnded ? 'finished' : (startMs > 0 && now >= startMs ? 'live' : 'waiting'),
              startMs,
              endMs,
              durationMin: room.duration_min || 30
            }
          });
          continue;
        }
      }

      activeNotifications.push(n);
    }

    return res.status(200).json({ notifications: activeNotifications });
  } catch (err) {
    console.error('[GET /api/notifications] Error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/notifications/:id/read - Mark notification as read (and any duplicates for same contest room)
router.post('/notifications/:id/read', requireAuth, async (req, res) => {
  try {
    const { data: notif } = await supabaseAdmin
      .from('notifications')
      .select('id, data')
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .maybeSingle();

    await supabaseAdmin
      .from('notifications')
      .update({ status: 'read' })
      .eq('id', req.params.id)
      .eq('user_id', req.user.id);

    if (notif?.data?.roomId) {
      await supabaseAdmin
        .from('notifications')
        .update({ status: 'read' })
        .eq('user_id', req.user.id)
        .contains('data', { roomId: notif.data.roomId });
    }

    return res.status(200).json({ success: true });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// POST /api/friends/duel-invite - Challenge friend to 1v1 duel
router.post('/duel-invite', requireAuth, async (req, res) => {
  try {
    const challengerId = req.user.id;
    const { targetUserId, roomId, roomCode } = req.body;

    if (!targetUserId || !roomCode) {
      return res.status(400).json({ error: 'Target user and room code are required.' });
    }

    // Get challenger's username
    const { data: challenger } = await supabaseAdmin
      .from('users')
      .select('username')
      .eq('id', challengerId)
      .single();

    const challengerName = challenger?.username || 'Your friend';

    // Insert notification
    const { data: notif, error } = await supabaseAdmin
      .from('notifications')
      .insert([{
        user_id: targetUserId,
        sender_id: challengerId,
        type: 'rematch_invite',
        message: `${challengerName} has challenged you to a 1v1 Duel!`,
        data: {
          subType: 'duel_invite',
          roomId,
          roomCode,
          challengerId,
          challengerName
        }
      }])
      .select('*')
      .single();

    if (error) throw error;

    return res.status(201).json({ success: true, notification: notif });
  } catch (err) {
    console.error('[POST /api/friends/duel-invite] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

// POST /api/friends/duel-respond - Accept or reject duel challenge
router.post('/duel-respond', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { notificationId, action } = req.body; // 'accept' | 'reject'

    // Fetch notification
    const { data: notif, error: nErr } = await supabaseAdmin
      .from('notifications')
      .select('*')
      .eq('id', notificationId)
      .eq('user_id', userId)
      .single();

    if (nErr || !notif) {
      throw new Error('Notification not found.');
    }

    // Mark as read
    await supabaseAdmin
      .from('notifications')
      .update({ status: 'read' })
      .eq('id', notificationId);

    const { roomCode, roomId, challengerId } = notif.data || {};

    // Get current user username
    const { data: responder } = await supabaseAdmin
      .from('users')
      .select('username')
      .eq('id', userId)
      .single();

    const responderName = responder?.username || 'Your friend';

    if (action === 'reject') {
      // Notify challenger that request was rejected
      await supabaseAdmin
        .from('notifications')
        .insert([{
          user_id: challengerId,
          sender_id: userId,
          type: 'rematch_invite',
          message: `${responderName} has rejected the request for duel`,
          data: { subType: 'duel_rejected', roomCode }
        }]);

      return res.status(200).json({ success: true, action: 'reject' });
    }

    // If accept: add user to room as player
    if (action === 'accept') {
      // Add or update room_members
      const { data: existing } = await supabaseAdmin
        .from('room_members')
        .select('*')
        .eq('room_id', roomId)
        .eq('user_id', userId)
        .single();

      if (!existing) {
        await supabaseAdmin
          .from('room_members')
          .insert([{
            room_id: roomId,
            user_id: userId,
            role: 'player',
            ready: true
          }]);
      } else {
        await supabaseAdmin
          .from('room_members')
          .update({ ready: true })
          .eq('room_id', roomId)
          .eq('user_id', userId);
      }

      // Ensure the duel room is marked live with started_at so the timer starts for both duelists
      await supabaseAdmin
        .from('rooms')
        .update({ status: 'live', started_at: new Date().toISOString() })
        .eq('id', roomId)
        .neq('status', 'live');

      return res.status(200).json({ success: true, action: 'accept', roomCode });
    }

    return res.status(400).json({ error: 'Invalid action.' });
  } catch (err) {
    console.error('[POST /api/friends/duel-respond] Error:', err.message);
    return res.status(400).json({ error: err.message });
  }
});

module.exports = router;
