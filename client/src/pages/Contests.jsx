import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Trophy,
  Calendar,
  Clock,
  Play,
  Lock,
  Eye,
  RefreshCw,
  Loader2,
  PlusCircle,
  Users,
  ShieldAlert,
  CheckCircle2,
  Award
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';

export default function Contests() {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();

  const [contests, setContests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState(null);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());

  const fetchContests = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setError('');
      const data = await apiRequest('/api/rooms/contests');
      setContests(data.contests || []);
    } catch (err) {
      console.error('Failed to load contests:', err);
      if (!silent) setError(err.message || 'Could not load contests.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchContests(false);
    const poll = setInterval(() => fetchContests(true), 3000);
    const tick = setInterval(() => setNow(Date.now()), 1000);

    const channelId = `contests-live:${Math.random().toString(36).slice(2, 8)}`;
    const rtChannel = supabase
      .channel(channelId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms' }, () => {
        fetchContests(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_members' }, () => {
        fetchContests(true);
      })
      .subscribe();

    return () => {
      clearInterval(poll);
      clearInterval(tick);
      supabase.removeChannel(rtChannel);
    };
  }, []);

  const handleJoinContest = async (contest) => {
    setJoiningId(contest.id);
    setError('');
    try {
      await apiRequest(`/api/rooms/contest/${contest.id}/join`, {
        method: 'POST'
      });
      navigate(`/arena/${contest.code}`);
    } catch (err) {
      setError(err.message || 'Could not join contest.');
    } finally {
      setJoiningId(null);
    }
  };

  const formatCountdown = (targetMs) => {
    const diff = Math.max(0, Math.floor((targetMs - now) / 1000));
    const hrs = Math.floor(diff / 3600);
    const mins = Math.floor((diff % 3600) / 60);
    const secs = diff % 60;
    const mStr = mins < 10 ? `0${mins}` : `${mins}`;
    const sStr = secs < 10 ? `0${secs}` : `${secs}`;
    if (hrs > 0) return `${hrs}:${mStr}:${sStr}`;
    return `${mStr}:${sStr}`;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-6">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <h1 className="text-3xl font-black text-white flex items-center gap-3">
              <Trophy className="w-8 h-8 text-amber-400" />
              Official Coding Contests
            </h1>
            <p className="text-xs md:text-sm text-slate-400 mt-1">
              Scheduled contests hosted by Admins. Students may enter during the first 5 minutes of start time.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchContests}
              disabled={loading}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            {isAdmin && (
              <Link
                to="/create-contest"
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all"
              >
                <PlusCircle className="w-4 h-4" />
                Host New Contest
              </Link>
            )}
          </div>
        </div>

        {error && (
          <div className="p-4 bg-red-950/40 border border-red-800 text-red-300 rounded-xl text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError('')} className="text-red-400 hover:text-white font-bold ml-4">✕</button>
          </div>
        )}

        {loading && contests.length === 0 ? (
          <div className="py-20 text-center text-slate-500 flex flex-col items-center gap-3">
            <Loader2 className="w-7 h-7 text-indigo-500 animate-spin" />
            <p className="text-xs font-mono">Loading scheduled contests...</p>
          </div>
        ) : contests.length === 0 ? (
          <div className="text-center py-20 bg-slate-900/30 border border-dashed border-slate-800 rounded-2xl">
            <Calendar className="w-10 h-10 text-slate-600 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-slate-300">No contests scheduled yet</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              {isAdmin
                ? 'Click "Host New Contest" to schedule a coding contest and notify all students.'
                : 'You will receive a notification as soon as an Admin schedules the next contest.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {contests.map((contest) => {
              const startMs = new Date(contest.scheduled_start || contest.created_at).getTime();
              const entryCloseMs = new Date(contest.entryClosesAt).getTime();
              const endMs = new Date(contest.endsAt).getTime();

              const isUpcoming = now < startMs && contest.status !== 'finished';
              const isFinished = contest.status === 'finished' || now >= endMs;
              const isLive = !isUpcoming && !isFinished;
              const entryOpen = isLive && now <= entryCloseMs;

              return (
                <div
                  key={contest.id}
                  className="bg-slate-900/70 border border-slate-800 hover:border-slate-700 p-5 rounded-2xl shadow-lg flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    {/* Top Status & Code */}
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-black text-indigo-400 bg-indigo-950/60 border border-indigo-900/50 px-2.5 py-0.5 rounded-lg">
                        #{contest.code}
                      </span>

                      {isLive ? (
                        <span className="text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> LIVE NOW
                        </span>
                      ) : isUpcoming ? (
                        <span className="text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                          UPCOMING
                        </span>
                      ) : (
                        <span className="text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-slate-800 text-slate-400 border border-slate-700">
                          ENDED
                        </span>
                      )}
                    </div>

                    {/* Title & Problem */}
                    <div>
                      <h3 className="text-base font-extrabold text-white">
                        {contest.title || `Contest #${contest.code}`}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Problem: <span className="text-slate-200 font-semibold">{contest.questionTitle}</span>{' '}
                        <span className="text-[10px] text-emerald-400">({contest.questionDifficulty})</span>
                      </p>
                    </div>

                    {/* Schedule Info */}
                    <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3 space-y-1.5 text-[11px] font-mono">
                      <div className="flex justify-between text-slate-400">
                        <span>Start Date:</span>
                        <span className="text-slate-200">
                          {new Date(startMs).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Duration:</span>
                        <span className="text-slate-200">{contest.duration_min} mins</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Participants:</span>
                        <span className="text-indigo-400 font-bold flex items-center gap-1">
                          <Users className="w-3 h-3" /> {contest.participantCount}
                        </span>
                      </div>
                      {contest.anti_cheat && (
                        <div className="flex justify-between text-slate-400">
                          <span>Anti-Cheat:</span>
                          <span className="text-red-400 font-semibold flex items-center gap-1">
                            <ShieldAlert className="w-3 h-3" /> Active ({contest.max_violations} strikes)
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Live Window / Winner Banner */}
                    {isUpcoming && (
                      <div className="text-xs font-mono text-amber-300 bg-amber-950/30 border border-amber-800/40 px-3 py-2 rounded-xl flex items-center justify-between">
                        <span>Starts in:</span>
                        <span className="font-bold">{formatCountdown(startMs)}</span>
                      </div>
                    )}

                    {isLive && (
                      <div className="text-xs font-mono text-indigo-300 bg-indigo-950/30 border border-indigo-800/40 px-3 py-2 rounded-xl flex items-center justify-between">
                        <span>Contest Time Left:</span>
                        <span className="font-bold">{formatCountdown(endMs)}</span>
                      </div>
                    )}

                    {isLive && entryOpen && !contest.hasJoined && !isAdmin && (
                      <div className="text-xs font-mono text-emerald-300 bg-emerald-950/30 border border-emerald-800/40 px-3 py-2 rounded-xl flex items-center justify-between">
                        <span>5-Min Entry Closes In:</span>
                        <span className="font-bold">{formatCountdown(entryCloseMs)}</span>
                      </div>
                    )}

                    {isFinished && contest.winner && (
                      <div className="text-xs bg-amber-950/30 border border-amber-700/40 px-3 py-2 rounded-xl flex items-center gap-2 text-amber-300">
                        <Award className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>
                          Winner: <strong className="text-white">{contest.winner.username}</strong> ({contest.winner.testsPassed}/{contest.winner.totalTests} tests)
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-2 border-t border-slate-800">
                    {isUpcoming ? (
                      <button
                        disabled
                        className="w-full py-2.5 bg-slate-800/70 text-slate-400 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed"
                      >
                        <Clock className="w-3.5 h-3.5" /> Opens at Scheduled Time
                      </button>
                    ) : isLive ? (
                      isAdmin ? (
                        <Link
                          to={`/arena/${contest.code}`}
                          className="w-full py-2.5 bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Eye className="w-4 h-4" /> Monitor Live Contest
                        </Link>
                      ) : contest.hasEndedExam ? (
                        <button
                          disabled
                          className="w-full py-2.5 bg-red-950/40 border border-red-900/50 text-red-400 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed"
                        >
                          <Lock className="w-3.5 h-3.5" /> Exam Ended (Cannot Re-Enter)
                        </button>
                      ) : contest.hasJoined ? (
                        <button
                          disabled
                          className="w-full py-2.5 bg-slate-800/70 border border-slate-700 text-slate-400 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed"
                        >
                          <Lock className="w-3.5 h-3.5" /> Already Entered (Single Entry Only)
                        </button>
                      ) : entryOpen ? (
                        <button
                          onClick={() => handleJoinContest(contest)}
                          disabled={joiningId === contest.id}
                          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/30 transition-all"
                        >
                          {joiningId === contest.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <>
                              <Play className="w-4 h-4 fill-white" />
                              Join Contest Now
                            </>
                          )}
                        </button>
                      ) : (
                        <button
                          disabled
                          className="w-full py-2.5 bg-red-950/40 border border-red-900/50 text-red-400 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed"
                        >
                          <Lock className="w-3.5 h-3.5" /> Entry Closed (First 5 Min Passed)
                        </button>
                      )
                    ) : (
                      <div className="space-y-2">
                        {contest.autoAbortedNoParticipants && (
                          <p className="text-[11px] font-semibold text-amber-400 text-center">
                            ⚠️ Auto-Aborted (0 students joined in 5 min)
                          </p>
                        )}
                        <Link
                          to={`/results/${contest.code}`}
                          className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-indigo-600/20 transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4" /> View Final Rankings & Winner
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
