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
  Circle
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';

export default function FriendsModal({ isOpen, onClose, initialTab = 'friends' }) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [friends, setFriends] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const { isUserOnline } = useAuth();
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
    if (isOpen) {
      setActiveTab(initialTab);
      loadData();
    }
  }, [isOpen, initialTab]);

  // Handle Accept or Reject
  const handleRespond = async (friendshipId, action) => {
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

  // Instant 1v1 Invite with Friend
  const handleInviteDuel = async () => {
    try {
      const res = await apiRequest('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({
          language: 'any',
          maxPlayers: 2,
          durationMin: 15,
          isPublic: false
        })
      });
      onClose();
      navigate(`/room/${res.room.code}`);
    } catch (err) {
      console.error('Failed to create duel room:', err);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header with Tabs */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('friends')}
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
              {pendingRequests.length > 0 && (
                <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse ml-0.5" />
              )}
            </button>
          </div>

          <button
            onClick={onClose}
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
              <p className="text-xs font-mono">Syncing friends...</p>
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
                        onClick={handleInviteDuel}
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
            <div className="space-y-3">
              {/* Pending Requests */}
              {pendingRequests.length > 0 && (
                <div className="space-y-2 mb-4">
                  <h4 className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    Incoming Friend Requests
                  </h4>
                  {pendingRequests.map(req => (
                    <div
                      key={req.friendshipId}
                      className="p-3 bg-slate-950 border border-indigo-900/40 rounded-2xl flex items-center justify-between"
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
                          onClick={() => handleRespond(req.friendshipId, 'accept')}
                          disabled={actionLoading}
                          className="p-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/30 transition-colors"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleRespond(req.friendshipId, 'reject')}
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

              {/* General Notifications */}
              {notifications.length === 0 && pendingRequests.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  <Bell className="w-10 h-10 text-slate-600 mx-auto mb-2 opacity-50" />
                  <p className="text-xs font-semibold text-slate-400">All caught up!</p>
                  <p className="text-[11px] text-slate-500 mt-1">No pending requests or alerts.</p>
                </div>
              ) : (
                notifications.map(n => (
                  <div
                    key={n.id}
                    className="p-3 bg-slate-950/60 border border-slate-800 rounded-xl text-xs flex items-start gap-2.5"
                  >
                    <Sparkles className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-slate-200">{n.message}</p>
                      <span className="text-[10px] text-slate-500 font-mono mt-1 block">
                        {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
