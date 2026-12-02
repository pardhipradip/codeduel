import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Users, 
  Bell, 
  X, 
  Check, 
  UserPlus, 
  Swords, 
  Loader2, 
  Sparkles,
  Flame,
  AlertCircle
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';
import CountdownModal from './CountdownModal';

export default function FriendsModal({ isOpen, onClose, initialTab = 'friends', onNotificationsUpdated }) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [friends, setFriends] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [now, setNow] = useState(Date.now());

  // Countdown state
  const [countdownActive, setCountdownActive] = useState(false);
  const [countdownRoomCode, setCountdownRoomCode] = useState('');
  const [countdownOpponent, setCountdownOpponent] = useState('');

  const { user, isUserOnline } = useAuth();
  const navigate = useNavigate();

  const loadData = async () => {
    try {
      setLoading(true);
      const [friendsData, notifsData] = await Promise.all([
        apiRequest('/api/friends').catch(() => ({ friends: [], pendingRequests: [] })),
        apiRequest('/api/friends/notifications').catch(() => ({ notifications: [] }))
      ]);

      setFriends(friendsData.friends || []);
      setPendingRequests(friendsData.pendingRequests || []);
      setNotifications(notifsData.notifications || []);
    } catch (err) {
      console.error('Failed to load friends/notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    loadData();

    const tick = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(loadData, 5000);

    const channel = user
      ? supabase
          .channel(`modal-notifs:${user.id}`)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
            () => {
              loadData();
            }
          )
          .subscribe()
      : null;

    return () => {
      clearInterval(tick);
      clearInterval(poll);
      if (channel) supabase.removeChannel(channel);
    };
  }, [isOpen, initialTab, user?.id]);

  const formatTimer = (targetMs) => {
    const diff = Math.max(0, Math.floor((targetMs - now) / 1000));
    const hrs = Math.floor(diff / 3600);
    const mins = Math.floor((diff % 3600) / 60);
    const secs = diff % 60;
    const mStr = mins < 10 ? `0${mins}` : `${mins}`;
    const sStr = secs < 10 ? `0${secs}` : `${secs}`;
    return hrs > 0 ? `${hrs}:${mStr}:${sStr}` : `${mStr}:${sStr}`;
  };

  const handleViewResultsAndDismiss = async (notifId, roomCode) => {
    // Immediately remove from UI and mark read on server
    setNotifications(prev => prev.filter(item => item.id !== notifId));
    try {
      await apiRequest(`/api/friends/notifications/${notifId}/read`, { method: 'POST' });
    } catch (err) {
      console.error('Failed to dismiss notification:', err);
    }
    onNotificationsUpdated?.();
    onClose();
    navigate(`/results/${roomCode}`);
  };

  // Handle Accept or Reject Friend Request
  const handleRespondFriend = async (friendshipId, action) => {
    setActionLoading(true);
    try {
      await apiRequest('/api/friends/respond', {
        method: 'POST',
        body: JSON.stringify({ friendshipId, action })
      });
      await loadData();
    } catch (err) {
      console.error('Failed to respond to request:', err);
    } finally {
      setActionLoading(false);
    }
  };

  // Click Duel next to a friend -> Open Create Match Room with 2 players locked
  const handleInviteDuel = (friend) => {
    onClose();
    navigate(`/create-room?friendId=${friend.id}&friendName=${encodeURIComponent(friend.username)}`);
  };

  // Respond to 1v1 Duel Challenge
  const handleRespondDuel = async (notification, action) => {
    setActionLoading(true);
    const roomCode = notification.data?.roomCode;

    try {
      const res = await apiRequest('/api/friends/duel-respond', {
        method: 'POST',
        body: JSON.stringify({
          notificationId: notification.id,
          action
        })
      });

      if (action === 'reject') {
        // Broadcast rejection to room waiting channel so challenger sees it
        if (roomCode) {
          supabase.channel(`room-wait:${roomCode}`).send({
            type: 'broadcast',
            event: 'duel_rejected',
            payload: {
              responderName: user?.email?.split('@')[0] || 'Opponent'
            }
          });
        }
        await loadData();
      } else if (action === 'accept') {
        // Broadcast accept & countdown trigger to challenger
        if (roomCode) {
          supabase.channel(`room-wait:${roomCode}`).send({
            type: 'broadcast',
            event: 'duel_countdown',
            payload: {
              roomCode,
              opponentName: user?.email?.split('@')[0] || 'Friend'
            }
          });
        }
        // Start respondent's own countdown
        setCountdownOpponent(notification.data?.challengerName || 'Challenger');
        setCountdownRoomCode(roomCode);
        setCountdownActive(true);
      }
    } catch (err) {
      console.error('Failed to respond to duel:', err);
    } finally {
      setActionLoading(false);
    }
  };

  // Dismiss viewed "friend_accepted" notifications when closing or leaving Notifications tab
  const dismissViewedFriendAccepted = async () => {
    const acceptedNotifs = notifications.filter(
      n => n.type === 'friend_accepted' && n.status === 'unread'
    );
    if (acceptedNotifs.length === 0) return;

    setNotifications(prev => prev.filter(n => n.type !== 'friend_accepted'));
    await Promise.all(
      acceptedNotifs.map(n =>
        apiRequest(`/api/friends/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {})
      )
    );
    onNotificationsUpdated?.();
  };

  const handleCloseModal = () => {
    if (activeTab === 'notifications') {
      dismissViewedFriendAccepted();
    }
    onClose();
  };

  // When 5-second countdown finishes, enter Arena!
  const handleCountdownFinish = () => {
    setCountdownActive(false);
    onClose();
    if (countdownRoomCode) {
      navigate(`/arena/${countdownRoomCode}`);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in fade-in zoom-in-95 duration-200">
          
          {/* Header with Tabs */}
          <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (activeTab === 'notifications') {
                    dismissViewedFriendAccepted();
                  }
                  setActiveTab('friends');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === 'friends'
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Users className="w-4 h-4" /> Friends ({friends.length})
              </button>

              <button
                onClick={() => setActiveTab('notifications')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 relative ${
                  activeTab === 'notifications'
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Bell className="w-4 h-4" /> Notifications
                {(pendingRequests.length > 0 || notifications.filter(n => n.status === 'unread').length > 0) && (
                  <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse ml-0.5" />
                )}
              </button>
            </div>

            <button
              onClick={handleCloseModal}
              className="text-slate-400 hover:text-white p-1 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content Body */}
          <div className="p-6 overflow-y-auto flex-1">
            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                <p className="text-xs font-mono">Syncing friends & duel challenges...</p>
              </div>
            ) : activeTab === 'friends' ? (
              <div className="space-y-3">
                {friends.length === 0 ? (
                  <div className="text-center py-12 text-slate-500">
                    <Users className="w-10 h-10 text-slate-600 mx-auto mb-2 opacity-50" />
                    <p className="text-xs font-semibold text-slate-400">No friends added yet</p>
                    <p className="text-[11px] text-slate-500 mt-1 max-w-xs mx-auto">
                      After competing in live matches, you can click "Add Friend" on opponents to duel them anytime!
                    </p>
                  </div>
                ) : (
                  friends.map((item) => {
                    const online = isUserOnline(item.friend.id);
                    return (
                      <div
                        key={item.friendshipId}
                        className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-2xl flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="relative">
                            <div className="w-9 h-9 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center font-bold text-xs">
                              {item.friend.username.charAt(0).toUpperCase()}
                            </div>
                            {/* Live Online / Offline Dot */}
                            <span
                              title={online ? 'Online now' : 'Offline'}
                              className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-slate-950 ${
                                online ? 'bg-emerald-400 shadow-sm shadow-emerald-400/80' : 'bg-slate-600'
                              }`}
                            />
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-white">
                                {item.friend.username}
                              </span>
                              <span
                                className={`text-[9px] font-mono px-1.5 py-0.2 rounded-full border ${
                                  online
                                    ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800'
                                    : 'bg-slate-900 text-slate-500 border-slate-800'
                                }`}
                              >
                                {online ? 'Online' : 'Offline'}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-400 font-mono">
                              Rating: {item.friend.rating || 1000}
                            </span>
                          </div>
                        </div>

                        <button
                          onClick={() => handleInviteDuel(item.friend)}
                          className="px-3 py-1.5 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5"
                        >
                          <Swords className="w-3.5 h-3.5" /> Duel
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              /* Notifications Tab */
              <div className="space-y-4">
                {/* 1. Duel Challenge Invites */}
                {notifications.filter(n => n.data?.subType === 'duel_invite' && n.status === 'unread').map(notif => (
                  <div
                    key={notif.id}
                    className="p-4 bg-gradient-to-r from-indigo-950/80 to-slate-900 border border-indigo-700/80 rounded-2xl shadow-xl space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="p-2 bg-indigo-600/30 text-indigo-400 rounded-xl border border-indigo-500/40">
                        <Swords className="w-5 h-5 text-indigo-300 animate-pulse" />
                      </div>
                      <div>
                        <h4 className="text-xs font-extrabold text-white">1v1 Duel Challenge!</h4>
                        <p className="text-xs text-slate-300 mt-0.5">{notif.message}</p>
                        <span className="text-[10px] text-indigo-400 font-mono block mt-1">
                          Room: #{notif.data?.roomCode}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-indigo-900/40">
                      <button
                        onClick={() => handleRespondDuel(notif, 'accept')}
                        disabled={actionLoading}
                        className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/30"
                      >
                        <Check className="w-3.5 h-3.5" /> Accept & Fight
                      </button>
                      <button
                        onClick={() => handleRespondDuel(notif, 'reject')}
                        disabled={actionLoading}
                        className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
                      >
                        <X className="w-3.5 h-3.5" /> Decline
                      </button>
                    </div>
                  </div>
                ))}

                {/* 2. Pending Friend Requests */}
                {pendingRequests.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      Friend Requests
                    </h4>
                    {pendingRequests.map(req => (
                      <div
                        key={req.friendshipId}
                        className="p-3 bg-slate-950 border border-slate-800 rounded-2xl flex items-center justify-between"
                      >
                        <div>
                          <span className="text-xs font-bold text-white block">
                            {req.from.username}
                          </span>
                          <span className="text-[11px] text-slate-400 font-mono">
                            Rating: {req.from.rating || 1000}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleRespondFriend(req.friendshipId, 'accept')}
                            disabled={actionLoading}
                            className="p-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleRespondFriend(req.friendshipId, 'reject')}
                            disabled={actionLoading}
                            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* 3. General Activity Alerts */}
                {notifications.filter(n => n.data?.subType !== 'duel_invite').length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      Notifications Log
                    </h4>
                    {notifications.filter(n => n.data?.subType !== 'duel_invite').map(n => {
                      const cInfo = n.contestInfo;
                      const isContestNotif = n.data?.subType === 'contest_invite' || n.data?.subType === 'contest_ended';
                      const startMs = cInfo?.startMs || 0;
                      const endMs = cInfo?.endMs || 0;
                      const isEnded =
                        n.data?.subType === 'contest_ended' ||
                        cInfo?.status === 'finished' ||
                        (endMs > 0 && now >= endMs);
                      const isLive = !isEnded && startMs > 0 && now >= startMs;
                      const isUpcoming = !isEnded && !isLive && startMs > 0 && now < startMs;
                      const roomCode = cInfo?.roomCode || n.data?.roomCode;

                      return (
                        <div
                          key={n.id}
                          className="p-3 bg-slate-950/60 border border-slate-800 rounded-xl text-xs flex items-start gap-2.5"
                        >
                          <Bell className={`w-4 h-4 flex-shrink-0 mt-0.5 ${isLive ? 'text-emerald-400 animate-pulse' : isEnded ? 'text-amber-400' : 'text-indigo-400'}`} />
                          <div className="flex-1">
                            {isContestNotif && (
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold font-mono ${
                                  isLive
                                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                    : isUpcoming
                                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                    : 'bg-slate-800 text-slate-300 border border-slate-700'
                                }`}>
                                  {isLive ? '● LIVE NOW' : isUpcoming ? 'STARTING SOON' : 'ENDED'}
                                </span>

                                {isUpcoming && (
                                  <span className="text-[11px] font-mono font-bold text-amber-300">
                                    Starts in {formatTimer(startMs)}
                                  </span>
                                )}
                                {isLive && endMs > 0 && (
                                  <span className="text-[11px] font-mono font-bold text-emerald-400">
                                    Ends in {formatTimer(endMs)}
                                  </span>
                                )}
                              </div>
                            )}

                            <p className="text-slate-200">{n.message}</p>

                            <div className="flex items-center justify-between mt-1.5">
                              <span className="text-[10px] text-slate-500 font-mono">
                                {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>

                              {isContestNotif && !isEnded && (
                                <button
                                  onClick={() => {
                                    onClose();
                                    navigate('/contests');
                                  }}
                                  className="text-[11px] font-bold text-indigo-400 hover:text-indigo-300"
                                >
                                  {isLive ? 'Join Contest →' : 'View Contests →'}
                                </button>
                              )}

                              {isContestNotif && isEnded && roomCode && (
                                <button
                                  onClick={() => handleViewResultsAndDismiss(n.id, roomCode)}
                                  className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300"
                                >
                                  View Results →
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {notifications.length === 0 && pendingRequests.length === 0 && (
                  <div className="text-center py-12 text-slate-500">
                    <Bell className="w-10 h-10 text-slate-600 mx-auto mb-2 opacity-50" />
                    <p className="text-xs font-semibold text-slate-400">All caught up!</p>
                    <p className="text-[11px] text-slate-500 mt-1">No pending invites or alerts.</p>
                  </div>
                )}
              </div>
            )}
          </div>

        </div>
      </div>

      {/* 5-to-1 Countdown Overlay */}
      <CountdownModal
        active={countdownActive}
        opponentName={countdownOpponent}
        onFinish={handleCountdownFinish}
      />
    </>
  );
}
