import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { 
  Users, 
  Crown, 
  CheckCircle2, 
  Clock, 
  ShieldAlert, 
  Copy, 
  Check, 
  Play, 
  LogOut, 
  Eye, 
  Loader2,
  AlertCircle,
  Swords
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';
import CountdownModal from '../components/CountdownModal';

export default function WaitingRoom() {
  const { code } = useParams();
  const [searchParams] = useSearchParams();
  const duelTarget = searchParams.get('duelTarget');

  const { user } = useAuth();
  const navigate = useNavigate();

  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');

  // Duel notification & countdown state
  const [countdownActive, setCountdownActive] = useState(false);
  const [countdownOpponent, setCountdownOpponent] = useState(duelTarget || 'Opponent');
  const [duelRejectMessage, setDuelRejectMessage] = useState('');

  // Fetch room details
  const fetchRoom = async () => {
    try {
      const data = await apiRequest(`/api/rooms/${code}`);
      setRoom(data.room);

      // If match is already live, redirect to Arena!
      if (data.room.status === 'live') {
        navigate(`/arena/${data.room.code}`);
      }
    } catch (err) {
      console.error('Failed to load room:', err);
      setError(err.message || 'Could not load room details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoom();

    // Subscribe to realtime changes on this room in Supabase
    const channel = supabase
      .channel(`room-wait:${code}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rooms', filter: `code=eq.${code}` },
        (payload) => {
          if (payload.new && payload.new.status === 'live') {
            navigate(`/arena/${code}`);
          } else {
            fetchRoom();
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_members' },
        () => {
          fetchRoom();
        }
      )
      .on('broadcast', { event: 'duel_countdown' }, (event) => {
        setCountdownOpponent(event.payload?.opponentName || duelTarget || 'Opponent');
        setCountdownActive(true);
      })
      .on('broadcast', { event: 'duel_rejected' }, (event) => {
        setDuelRejectMessage(`${event.payload?.responderName || duelTarget || 'Opponent'} has rejected the request for duel`);
      })
      .subscribe();

    // Periodic poll fallback every 3 seconds
    const interval = setInterval(fetchRoom, 3000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, [code]);

  const isHost = room?.host_id === user?.id;
  const currentMember = room?.members?.find(m => m.userId === user?.id);

  // Copy room code to clipboard
  const handleCopyCode = () => {
    if (!room) return;
    navigator.clipboard.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Toggle Ready Status
  const handleToggleReady = async () => {
    if (!currentMember || !room) return;
    setActionLoading(true);
    try {
      await apiRequest(`/api/rooms/${room.id}/ready`, {
        method: 'POST',
        body: JSON.stringify({ ready: !currentMember.ready })
      });
      await fetchRoom();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Host Starts Match
  const handleStartMatch = async () => {
    if (!room || !isHost) return;
    setActionLoading(true);
    setError('');

    try {
      await apiRequest(`/api/rooms/${room.id}/start`, {
        method: 'POST'
      });
      navigate(`/arena/${room.code}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // When 5-second countdown finishes, enter Arena
  const handleCountdownFinish = () => {
    setCountdownActive(false);
    navigate(`/arena/${room?.code || code}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400 gap-3">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        <p className="text-xs font-mono">Entering waiting room #{code}...</p>
      </div>
    );
  }

  if (error && !room) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center px-4">
        <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl max-w-md text-center">
          <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-white mb-2">Room Unavailable</h2>
          <p className="text-xs text-slate-400 mb-6">{error}</p>
          <Link
            to="/lobby"
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold"
          >
            Back to Lobby
          </Link>
        </div>
      </div>
    );
  }

  const players = room?.members?.filter(m => m.role === 'player') || [];
  const spectators = room?.members?.filter(m => m.role === 'spectator') || [];
  const allReady = players.length >= 1 && players.every(p => p.ready);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-6">
      <div className="max-w-4xl mx-auto space-y-6">
        
        {/* Top Header Card */}
        <div className="bg-slate-900/70 border border-slate-800 p-6 md:p-8 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-semibold">
                Waiting for Host to Start
              </span>
              {room.anti_cheat && (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/30 font-semibold flex items-center gap-1">
                  <ShieldAlert className="w-3 h-3" /> Anti-Cheat Active
                </span>
              )}
            </div>

            <h1 className="text-2xl md:text-3xl font-black text-white">
              Duel Chamber #{room.code}
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Match Duration: <strong className="text-white">{room.duration_min} mins</strong> &bull; Allowed: <strong className="text-white uppercase">{room.language}</strong>
            </p>
          </div>

          {/* Room Code Card with 1-Click Copy */}
          <div className="flex items-center gap-3 bg-slate-950 p-3 rounded-xl border border-slate-800">
            <div>
              <span className="text-[10px] text-slate-500 uppercase tracking-widest font-mono block">Room Code</span>
              <span className="text-2xl font-black font-mono tracking-widest text-indigo-400">{room.code}</span>
            </div>
            <button
              onClick={handleCopyCode}
              title="Copy code to share with friends"
              className="p-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors ml-2"
            >
              {copied ? <Check className="w-4 h-4 text-white" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* 5-second synced duel countdown modal */}
        <CountdownModal
          active={countdownActive}
          onFinish={handleCountdownFinish}
          opponentName={countdownOpponent}
        />

        {/* Duel Invitation Status Banner */}
        {duelTarget && !duelRejectMessage && !countdownActive && (
          <div className="bg-gradient-to-r from-indigo-950/60 to-purple-950/40 border border-indigo-500/40 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center shrink-0">
                <Swords className="w-5 h-5 text-indigo-400 animate-pulse" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">1v1 Duel Challenge Dispatched</h4>
                <p className="text-xs text-slate-400">
                  Challenge sent to <strong className="text-indigo-300">{duelTarget}</strong>. A 5-second synced countdown will launch the moment they accept!
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono text-indigo-400 self-start sm:self-auto bg-slate-950/50 px-3 py-1.5 rounded-lg border border-slate-800">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Awaiting Acceptance
            </div>
          </div>
        )}

        {/* Duel Rejection Alert */}
        {duelRejectMessage && (
          <div className="bg-red-950/40 border border-red-800/80 p-5 rounded-2xl text-center space-y-3 animate-in zoom-in-95 shadow-xl">
            <AlertCircle className="w-8 h-8 text-red-400 mx-auto" />
            <h4 className="text-sm font-bold text-white">{duelRejectMessage}</h4>
            <p className="text-xs text-slate-400">Your duel challenge was declined. You can invite another friend or return to the lobby.</p>
            <div className="flex justify-center gap-3 pt-1">
              <Link to="/lobby" className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold">
                Return to Lobby
              </Link>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 bg-red-950/40 border border-red-800 text-red-300 rounded-xl text-xs">
            {error}
          </div>
        )}

        {/* Players & Spectators List */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Contestants (2 cols) */}
          <div className="md:col-span-2 bg-slate-900/60 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-400" /> Contestants ({players.length}/{room.max_players})
              </h3>
              <span className="text-xs text-slate-400 font-mono">
                {players.filter(p => p.ready).length} of {players.length} ready
              </span>
            </div>

            <div className="space-y-2.5">
              {players.map((p) => {
                const isMe = p.userId === user?.id;
                return (
                  <div
                    key={p.userId}
                    className={`p-3.5 rounded-xl border flex items-center justify-between transition-colors ${
                      isMe 
                        ? 'bg-indigo-950/30 border-indigo-700/60' 
                        : 'bg-slate-950/70 border-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center font-bold text-xs">
                        {p.username.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-white">
                            {p.username} {isMe && '(You)'}
                          </span>
                          {p.isHost && (
                            <span className="flex items-center gap-0.5 text-[10px] text-amber-400 font-semibold bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.2 rounded">
                              <Crown className="w-3 h-3" /> Host
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400 font-mono">
                          Rating: {p.rating}
                        </span>
                      </div>
                    </div>

                    <div>
                      {p.ready ? (
                        <span className="text-xs font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 rounded-full flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-slate-400 bg-slate-800 border border-slate-700 px-2.5 py-1 rounded-full flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> Not Ready
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Spectators & Match Rules (1 col) */}
          <div className="space-y-6">
            {/* Match Rules Card */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 text-xs space-y-3">
              <h4 className="font-bold text-white uppercase text-[11px] tracking-wider text-slate-400">
                Match Criteria
              </h4>
              <div className="space-y-1.5 text-slate-300 font-mono text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Language:</span>
                  <span className="uppercase text-white font-semibold">{room.language}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Duration:</span>
                  <span className="text-white font-semibold">{room.duration_min} mins</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Anti-Cheat:</span>
                  <span className={room.anti_cheat ? 'text-red-400 font-semibold' : 'text-slate-400'}>
                    {room.anti_cheat ? `${room.max_violations} Strikes (${room.violation_action})` : 'Disabled'}
                  </span>
                </div>
              </div>
            </div>

            {/* Spectators Card */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 text-xs">
              <h4 className="font-bold text-white flex items-center gap-1.5 mb-2">
                <Eye className="w-4 h-4 text-slate-400" /> Spectators ({spectators.length})
              </h4>
              {spectators.length === 0 ? (
                <p className="text-[11px] text-slate-500">No viewers watching yet.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {spectators.map(s => (
                    <span key={s.userId} className="px-2 py-1 bg-slate-950 border border-slate-800 rounded-md text-[11px] text-slate-300">
                      {s.username}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Action Controls Bar */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/lobby"
            className="text-xs text-slate-400 hover:text-white flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <LogOut className="w-4 h-4" /> Leave Room
          </Link>

          <div className="flex items-center gap-3">
            {/* Player Ready Toggle */}
            {currentMember && currentMember.role === 'player' && (
              <button
                onClick={handleToggleReady}
                disabled={actionLoading}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md ${
                  currentMember.ready
                    ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/30'
                }`}
              >
                {currentMember.ready ? 'Mark as Not Ready' : 'Ready Up!'}
              </button>
            )}

            {/* Host Start Match Button */}
            {isHost && (
              <button
                onClick={handleStartMatch}
                disabled={actionLoading || players.length === 0}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-emerald-600/30 transition-all"
              >
                {actionLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-white" /> Start Match
                  </>
                )}
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
