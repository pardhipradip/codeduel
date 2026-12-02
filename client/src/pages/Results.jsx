import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { 
  Trophy, 
  Crown, 
  Clock, 
  TrendingUp, 
  TrendingDown, 
  ArrowLeft, 
  RotateCcw, 
  Swords, 
  CheckCircle2, 
  Award,
  Loader2,
  Users,
  UserPlus,
  Check,
  Calendar,
  LayoutDashboard
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';

export default function Results() {
  const { code } = useParams();
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();

  const [resultsData, setResultsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rematching, setRematching] = useState(false);
  const [error, setError] = useState('');
  const [sentFriends, setSentFriends] = useState({});

  const handleAddFriend = async (targetUserId) => {
    try {
      await apiRequest('/api/friends/request', {
        method: 'POST',
        body: JSON.stringify({ targetUserId })
      });
      setSentFriends(prev => ({ ...prev, [targetUserId]: true }));
    } catch (err) {
      setSentFriends(prev => ({ ...prev, [targetUserId]: true }));
    }
  };

  useEffect(() => {
    async function fetchResults() {
      try {
        setLoading(true);
        const data = await apiRequest(`/api/rooms/${code}/results`);
        setResultsData(data);

        // If current user is winner, trigger confetti!
        const myResult = data.results?.find(r => r.userId === user?.id);
        if (myResult && myResult.rank === 1) {
          confetti({
            particleCount: 150,
            spread: 90,
            origin: { y: 0.5 }
          });
        }
      } catch (err) {
        console.error('Failed to fetch results:', err);
        setError(err.message || 'Could not load match results.');
      } finally {
        setLoading(false);
      }
    }
    fetchResults();

    // Listen for rematch broadcast
    const channel = supabase
      .channel(`room:${code}`)
      .on('broadcast', { event: 'rematch_created' }, ({ payload }) => {
        if (payload.newRoomCode) {
          navigate(`/room/${payload.newRoomCode}`);
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [code, user?.id]);

  const handleRematch = async () => {
    if (!resultsData?.room?.id) return;
    setRematching(true);
    try {
      const data = await apiRequest(`/api/rooms/${resultsData.room.id}/rematch`, {
        method: 'POST'
      });
      // Broadcast to all participants in this match
      supabase.channel(`room:${code}`).send({
        type: 'broadcast',
        event: 'rematch_created',
        payload: { newRoomCode: data.newRoom.code }
      });
      navigate(`/room/${data.newRoom.code}`);
    } catch (err) {
      setError(err.message || 'Failed to initialize rematch.');
    } finally {
      setRematching(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400 gap-3">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        <p className="text-xs font-mono">Compiling final match standings...</p>
      </div>
    );
  }

  const results = resultsData?.results || [];
  const myResult = results.find(r => r.userId === user?.id);
  const winner = results[0];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-12 px-6">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Header Navigation */}
        <div className="flex items-center justify-between">
          <Link
            to="/contests"
            className="text-xs text-slate-400 hover:text-white flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Contests
          </Link>
        </div>

        {/* Victory / Defeat Hero Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950/50 to-slate-900 border border-slate-800 p-8 rounded-3xl text-center relative overflow-hidden shadow-2xl">
          <div className="inline-flex p-3 bg-indigo-600/20 text-indigo-400 rounded-2xl mb-4 border border-indigo-500/30">
            <Trophy className="w-10 h-10 text-amber-400" />
          </div>

          <h1 className="text-3xl md:text-5xl font-black text-white mb-2">
            {isAdmin
              ? (resultsData?.room?.title || 'CONTEST RESULTS')
              : myResult?.rank === 1 && myResult?.testsPassed > 0
              ? 'VICTORY!'
              : 'CONTEST CONCLUDED'}
          </h1>

          <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
            {results.length === 0
              ? 'Contest Auto-Aborted: No students joined within the 5-minute entry window.'
              : !winner
              ? 'No student submissions were recorded for this contest.'
              : !isAdmin && myResult?.rank === 1 && myResult?.testsPassed > 0
              ? 'Congratulations! You solved the challenge with the highest score and claimed 1st place.'
              : winner.testsPassed > 0
              ? `🏆 ${winner.username} secured 1st place (${winner.testsPassed}/3 tests passed).`
              : 'Contest concluded. Final participant standings and rating updates are listed below.'}
          </p>

          {/* Rating Change Pill */}
          {myResult && (
            <div className="inline-flex items-center gap-2 bg-slate-950/80 border border-slate-800 px-5 py-2.5 rounded-2xl text-xs font-mono shadow-lg">
              <span className="text-slate-400">Elo Update:</span>
              <span className="font-bold text-white text-sm">{myResult.currentRating}</span>
              {myResult.ratingChange > 0 ? (
                <span className="text-emerald-400 font-bold flex items-center gap-1">
                  <TrendingUp className="w-4 h-4" /> +{myResult.ratingChange}
                </span>
              ) : myResult.ratingChange < 0 ? (
                <span className="text-red-400 font-bold flex items-center gap-1">
                  <TrendingDown className="w-4 h-4" /> {myResult.ratingChange}
                </span>
              ) : (
                <span className="text-slate-500 font-bold">±0</span>
              )}
            </div>
          )}
        </div>

        {/* Standings Table */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-400" /> Official Final Standings
            </h3>
            <span className="text-xs text-slate-500 font-mono">
              Evaluated on Supabase Cloud
            </span>
          </div>

          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] text-slate-500 font-mono bg-slate-950/40 uppercase">
                <th className="py-3 px-4 w-14 text-center">Rank</th>
                <th className="py-3 px-4">Duelist</th>
                <th className="py-3 px-4 text-center">Tests Passed</th>
                <th className="py-3 px-4 text-center">Efficiency</th>
                <th className="py-3 px-4 text-center">Finish Time</th>
                <th className="py-3 px-4 text-right">Rating Δ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {results.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 font-sans">
                    No student participants or submissions found for this contest.
                  </td>
                </tr>
              ) : results.map((r) => {
                const isMe = r.userId === user?.id;
                return (
                  <tr
                    key={r.userId}
                    className={isMe ? 'bg-indigo-950/40 text-white font-semibold' : 'text-slate-300'}
                  >
                    <td className="py-3.5 px-4 text-center font-bold">
                      {r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : `#${r.rank}`}
                    </td>
                    <td className="py-3.5 px-4 font-sans">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white text-xs">
                          {r.username} {isMe && '(You)'}
                        </span>
                        <span className="text-[10px] font-mono text-indigo-400 bg-indigo-950/60 px-1.5 py-0.5 rounded border border-indigo-800/40">
                          {r.currentRating}
                        </span>
                        {!isAdmin && !isMe && (
                          <button
                            onClick={() => handleAddFriend(r.userId)}
                            disabled={sentFriends[r.userId]}
                            className={`text-[10px] px-2 py-0.5 rounded-md border flex items-center gap-1 transition-colors ${
                              sentFriends[r.userId]
                                ? 'bg-emerald-950/50 border-emerald-800 text-emerald-400'
                                : 'bg-slate-800 hover:bg-indigo-600 border-slate-700 text-slate-300 hover:text-white'
                            }`}
                          >
                            {sentFriends[r.userId] ? (
                              <><Check className="w-2.5 h-2.5" /> Sent</>
                            ) : (
                              <><UserPlus className="w-2.5 h-2.5" /> Add Friend</>
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold">
                      <span className="text-emerald-400">{r.testsPassed}/3</span>
                    </td>
                    <td className="py-3.5 px-4 text-center text-indigo-400">
                      {r.efficiency > 0 ? r.efficiency : '--'}
                    </td>
                    <td className="py-3.5 px-4 text-center text-slate-400">
                      {r.finishTime > 0 ? `${Math.floor(r.finishTime / 60)}m ${r.finishTime % 60}s` : '--'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold">
                      {r.ratingChange > 0 ? (
                        <span className="text-emerald-400">+{r.ratingChange}</span>
                      ) : r.ratingChange < 0 ? (
                        <span className="text-red-400">{r.ratingChange}</span>
                      ) : (
                        <span className="text-slate-500">0</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-800">
          <Link
            to="/dashboard"
            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-xl text-xs font-semibold border border-slate-800 transition-colors flex items-center gap-2"
          >
            <LayoutDashboard className="w-4 h-4" /> Back to Dashboard
          </Link>

          <Link
            to="/contests"
            className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2"
          >
            <Calendar className="w-4 h-4" /> View All Contests
          </Link>
        </div>

      </div>
    </div>
  );
}
