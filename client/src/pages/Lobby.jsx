import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Swords, 
  PlusCircle, 
  Users, 
  Clock, 
  Eye, 
  ShieldAlert, 
  Search, 
  RefreshCw, 
  Loader2,
  Lock,
  Globe
} from 'lucide-react';
import { apiRequest } from '../lib/api';

export default function Lobby() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();

  const fetchPublicRooms = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await apiRequest('/api/rooms/public');
      setRooms(data.rooms || []);
    } catch (err) {
      console.error('Failed to load public rooms:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPublicRooms();
  }, []);

  const handleJoinByCode = async (e, asRole = 'player') => {
    e.preventDefault();
    if (!joinCode.trim()) return;

    setJoining(true);
    setError('');

    try {
      const data = await apiRequest('/api/rooms/join', {
        method: 'POST',
        body: JSON.stringify({
          code: joinCode.trim().toUpperCase(),
          role: asRole
        })
      });
      navigate(`/room/${data.room.code}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setJoining(false);
    }
  };

  const handleJoinPublic = async (code, asRole = 'player') => {
    setJoining(true);
    setError('');
    try {
      const data = await apiRequest('/api/rooms/join', {
        method: 'POST',
        body: JSON.stringify({ code, role: asRole })
      });
      navigate(`/room/${data.room.code}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-6">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <h1 className="text-3xl font-black text-white flex items-center gap-3">
              <Swords className="w-8 h-8 text-indigo-500" />
              Multiplayer Match Lobby
            </h1>
            <p className="text-xs md:text-sm text-slate-400 mt-1">
              Join a public match, enter a private duel code, or create your own custom room.
            </p>
          </div>

          <Link
            to="/create-room"
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all self-start md:self-auto"
          >
            <PlusCircle className="w-4 h-4" />
            Create Match Room
          </Link>
        </div>

        {/* Alerts */}
        {error && (
          <div className="p-4 bg-red-950/40 border border-red-800 text-red-300 rounded-xl text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError('')} className="text-red-400 hover:text-white font-bold ml-4">✕</button>
          </div>
        )}

        {/* Join by Private Room Code Card */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-lg">
          <h2 className="text-sm font-bold text-white mb-2 flex items-center gap-2">
            <Lock className="w-4 h-4 text-indigo-400" /> Enter Private Room Code
          </h2>
          <p className="text-xs text-slate-400 mb-4">
            Have a 6-character duel code from a friend or teacher? Enter it below.
          </p>

          <form onSubmit={(e) => handleJoinByCode(e, 'player')} className="flex flex-wrap items-center gap-3 max-w-lg">
            <input
              type="text"
              maxLength={6}
              placeholder="e.g. DUEL9X"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="flex-1 min-w-[160px] bg-slate-950 border border-slate-800 rounded-xl py-2 px-4 text-sm font-mono tracking-widest text-white uppercase placeholder-slate-600 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={joining || joinCode.length < 4}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold rounded-xl text-xs transition-colors shadow-md shadow-indigo-600/20"
            >
              {joining ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Join as Player'}
            </button>
            <button
              type="button"
              onClick={(e) => handleJoinByCode(e, 'spectator')}
              disabled={joining || joinCode.length < 4}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 font-semibold rounded-xl text-xs transition-colors flex items-center gap-1.5"
            >
              <Eye className="w-4 h-4 text-slate-400" /> Spectate
            </button>
          </form>
        </div>

        {/* Public Rooms List */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-emerald-400" /> Live Public Rooms
            </h2>
            <button
              onClick={fetchPublicRooms}
              disabled={loading}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="py-16 text-center text-slate-500 flex flex-col items-center gap-3">
              <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
              <p className="text-xs font-mono">Fetching active cloud rooms...</p>
            </div>
          ) : rooms.length === 0 ? (
            <div className="text-center py-16 bg-slate-900/30 border border-dashed border-slate-800 rounded-2xl">
              <Users className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-300">No public matches active</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto mb-4">
                Be the first to create a room and invite your classmates to duel!
              </p>
              <Link
                to="/create-room"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs inline-flex items-center gap-1.5 shadow-md shadow-indigo-600/30"
              >
                <PlusCircle className="w-4 h-4" /> Create Room
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {rooms.map((room) => {
                const isFull = room.playerCount >= room.max_players;
                const isLive = room.status === 'live';

                return (
                  <div
                    key={room.id}
                    className="bg-slate-900/60 border border-slate-800 hover:border-slate-700/80 p-5 rounded-2xl transition-all shadow-md flex flex-col justify-between"
                  >
                    <div>
                      {/* Top Badges */}
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-mono text-sm font-black text-indigo-400 bg-indigo-950/60 border border-indigo-900/50 px-2.5 py-0.5 rounded-lg">
                          #{room.code}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {room.anti_cheat && (
                            <span className="text-[10px] bg-red-950/60 text-red-400 border border-red-900/40 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3" /> Anti-Cheat
                            </span>
                          )}
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                              isLive
                                ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                                : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                            }`}
                          >
                            {isLive ? 'Live Battle' : 'Waiting'}
                          </span>
                        </div>
                      </div>

                      {/* Host Info */}
                      <div className="text-xs text-slate-300 font-semibold mb-3">
                        Host: <span className="text-white font-bold">{room.host?.username || 'Duelist'}</span>{' '}
                        <span className="text-slate-500 font-mono">({room.host?.rating ?? 1000})</span>
                      </div>

                      {/* Match Specs */}
                      <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-400 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 mb-4 font-mono">
                        <div>
                          <span className="text-slate-500 block text-[10px]">Lang</span>
                          <span className="text-slate-200 uppercase font-semibold">{room.language}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[10px]">Time</span>
                          <span className="text-slate-200 font-semibold">{room.duration_min}m</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[10px]">Players</span>
                          <span className={isFull ? 'text-red-400 font-bold' : 'text-emerald-400 font-bold'}>
                            {room.playerCount}/{room.max_players}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Join Actions */}
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
                      {!isLive && !isFull && (
                        <button
                          onClick={() => handleJoinPublic(room.code, 'player')}
                          disabled={joining}
                          className="flex-1 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg text-xs transition-colors shadow-sm"
                        >
                          Join Match
                        </button>
                      )}
                      <button
                        onClick={() => handleJoinPublic(room.code, 'spectator')}
                        disabled={joining}
                        className="flex-1 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-400" /> Spectate
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
