import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Trophy, 
  Swords, 
  Flame, 
  CheckCircle2, 
  XCircle, 
  Code, 
  ArrowRight, 
  Award, 
  Play,
  Clock,
  Cpu,
  Sparkles,
  Calendar,
  PlusCircle,
  Shield
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { apiRequest } from '../lib/api';

export default function Dashboard() {
  const { user, profile, isAdmin, refreshProfile } = useAuth();

  const [submissions, setSubmissions] = useState([]);
  const [contestResults, setContestResults] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [contests, setContests] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const rating = profile?.rating ?? 1000;
  const derivedWins = contestResults.filter(r => r.rank === 1).length;
  const derivedLosses = contestResults.filter(r => r.rank > 1).length;
  const wins = Math.max(profile?.wins ?? 0, derivedWins);
  const losses = Math.max(profile?.losses ?? 0, derivedLosses);
  const totalMatches = Math.max(wins + losses, contestResults.length);
  const winRate = totalMatches > 0 ? Math.round((wins / totalMatches) * 100) : 0;
  const ratingDeltaFromBase = rating - 1000;
  const username = profile?.username || user?.email?.split('@')[0] || 'Duelist';

  useEffect(() => {
    async function loadUserData() {
      if (!user) return;
      try {
        setLoadingHistory(true);
        refreshProfile();

        // Fetch recent contest submissions (only actual match/contest submissions)
        const { data: subs } = await supabase
          .from('submissions')
          .select('*, questions(title, difficulty), rooms(code, title, is_contest, status)')
          .eq('user_id', user.id)
          .not('room_id', 'is', null)
          .order('submitted_at', { ascending: false })
          .limit(6);

        // Fetch student's official contest & 1v1 duel results (deduplicated by room_id)
        const { data: resRows } = await supabase
          .from('results')
          .select('*, rooms(code, title, is_contest, scheduled_start)')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20);

        const seenRoomIds = new Set();
        const uniqueResults = [];
        for (const r of (resRows || [])) {
          if (r.room_id && seenRoomIds.has(r.room_id)) continue;
          if (r.room_id) seenRoomIds.add(r.room_id);
          uniqueResults.push(r);
        }

        // Fetch user badges
        const { data: achs } = await supabase
          .from('achievements')
          .select('*')
          .eq('user_id', user.id);

        setSubmissions(subs || []);
        setContestResults(uniqueResults.slice(0, 8));
        setAchievements(achs || []);

        // Fetch scheduled contests
        try {
          const contestRes = await apiRequest('/api/rooms/contests');
          setContests(contestRes.contests || []);
        } catch (e) {
          // ignore if migration not yet applied
        }
      } catch (err) {
        console.error('Failed to load user history:', err);
      } finally {
        setLoadingHistory(false);
      }
    }
    loadUserData();
  }, [user]);

  const hasBadge = (badgeName) => achievements.some(a => a.badge === badgeName);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-6">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-indigo-950/70 via-slate-900 to-slate-900 border border-indigo-900/40 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl">
          <div>
            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-mono mb-3 ${
              isAdmin
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                : 'bg-indigo-500/10 border-indigo-500/30 text-indigo-300'
            }`}>
              {isAdmin ? (
                <><Shield className="w-3.5 h-3.5 text-amber-400" /> Admin Control Center</>
              ) : (
                <><Flame className="w-3.5 h-3.5 text-indigo-400" /> Student Duelist</>
              )}
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              Welcome back, <span className="text-indigo-400">{username}</span>!
            </h1>
            <p className="text-xs md:text-sm text-slate-400 mt-1">
              {isAdmin
                ? 'Schedule coding contests, monitor live student submissions, and publish official rankings.'
                : 'Practice algorithms, compete in scheduled contests, and track your Elo rating.'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {isAdmin ? (
              <>
                <Link
                  to="/contests"
                  className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-xl text-xs flex items-center gap-2 border border-slate-700 transition-all"
                >
                  <Calendar className="w-4 h-4 text-amber-400" />
                  All Contests
                </Link>
                <Link
                  to="/create-contest"
                  className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-amber-600/30 transition-all"
                >
                  <PlusCircle className="w-4 h-4" />
                  Host Contest
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/practice"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-emerald-600/30 transition-all"
                >
                  <Code className="w-4 h-4" />
                  Solo Practice
                </Link>
                <Link
                  to="/contests"
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all"
                >
                  <Calendar className="w-4 h-4" />
                  Upcoming Contests
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Stat Cards (Students Only) */}
        {!isAdmin && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {/* Rating */}
          <div className="bg-slate-900/70 border border-slate-800 p-5 rounded-xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400 font-medium">Elo Rating</span>
              <Trophy className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-2xl font-black text-white">{rating}</p>
            <p className="text-[11px] text-slate-500 mt-1">
              K-32 Elo{' '}
              <span className={ratingDeltaFromBase >= 0 ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'}>
                ({ratingDeltaFromBase >= 0 ? `+${ratingDeltaFromBase}` : ratingDeltaFromBase} net)
              </span>
            </p>
          </div>

          {/* Wins */}
          <div className="bg-slate-900/70 border border-slate-800 p-5 rounded-xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400 font-medium">Victories</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl font-black text-emerald-400">{wins}</p>
            <p className="text-[11px] text-slate-500 mt-1">1st place match finishes</p>
          </div>

          {/* Losses */}
          <div className="bg-slate-900/70 border border-slate-800 p-5 rounded-xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400 font-medium">Defeats</span>
              <XCircle className="w-4 h-4 text-red-400" />
            </div>
            <p className="text-2xl font-black text-red-400">{losses}</p>
            <p className="text-[11px] text-slate-500 mt-1">Ranked below 1st</p>
          </div>

          {/* Win Rate */}
          <div className="bg-slate-900/70 border border-slate-800 p-5 rounded-xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400 font-medium">Win Ratio</span>
              <Award className="w-4 h-4 text-indigo-400" />
            </div>
            <p className="text-2xl font-black text-white">{winRate}%</p>
            <p className="text-[11px] text-slate-500 mt-1">{totalMatches} total matches</p>
          </div>
        </div>
        )}

        {/* Admin Contest Management Overview Metrics */}
        {isAdmin && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-900/70 border border-slate-800 p-5 rounded-xl">
              <span className="text-xs text-slate-400 font-medium block mb-2">Total Contests Hosted</span>
              <p className="text-2xl font-black text-white">{contests.length}</p>
              <p className="text-[11px] text-slate-500 mt-1">Platform Total</p>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 p-5 rounded-xl">
              <span className="text-xs text-slate-400 font-medium block mb-2">Active / Live</span>
              <p className="text-2xl font-black text-emerald-400">{contests.filter(c => c.status === 'live').length}</p>
              <p className="text-[11px] text-slate-500 mt-1">Accepting submissions</p>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 p-5 rounded-xl">
              <span className="text-xs text-slate-400 font-medium block mb-2">Upcoming</span>
              <p className="text-2xl font-black text-amber-400">{contests.filter(c => c.status === 'waiting').length}</p>
              <p className="text-[11px] text-slate-500 mt-1">Scheduled for students</p>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 p-5 rounded-xl">
              <span className="text-xs text-slate-400 font-medium block mb-2">Completed</span>
              <p className="text-2xl font-black text-indigo-400">{contests.filter(c => c.status === 'finished').length}</p>
              <p className="text-[11px] text-slate-500 mt-1">Official rankings finalized</p>
            </div>
          </div>
        )}

        {/* Scheduled Contests Overview */}
        {(() => {
          const visibleContests = isAdmin
            ? contests
            : contests.filter(c => c.status !== 'finished');

          return (
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-400" />
                  {isAdmin ? 'Hosted Contests & Winners' : 'Upcoming & Live Contests'}
                </h3>
                <Link to="/contests" className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1">
                  View All <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {visibleContests.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {isAdmin
                    ? 'You have not hosted any contests yet. Click "Host Contest" to create one.'
                    : 'No upcoming or live contests right now. Check Recent Contest Submissions below for past results!'}
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {visibleContests.slice(0, 3).map((c) => (
                    <div key={c.id} className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="font-mono text-[11px] font-bold text-indigo-400">#{c.code}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                            c.status === 'live'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                              : c.status === 'waiting'
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                              : 'bg-slate-800 text-slate-400'
                          }`}>
                            {c.status === 'live' ? 'LIVE' : c.status === 'waiting' ? 'UPCOMING' : 'ENDED'}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-white truncate">{c.title || `Contest #${c.code}`}</h4>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {new Date(c.scheduled_start || c.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                        </p>
                        {c.status === 'finished' && c.winner && (
                          <p className="text-[11px] text-amber-300 mt-1.5 font-semibold">
                            🏆 Winner: {c.winner.username} ({c.winner.testsPassed}/{c.winner.totalTests})
                          </p>
                        )}
                      </div>
                      <Link
                        to={c.status === 'finished' ? `/results/${c.code}` : '/contests'}
                        className="text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                      >
                        {c.status === 'finished' ? 'View Standings & Winner' : 'Open Contest Page'} <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* Dashboard Sections Grid (Students Only) */}
        {!isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Badges and Achievements */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <Award className="w-4 h-4 text-indigo-400" /> Badges & Achievements
            </h3>
            <div className="space-y-3">
              {/* Badge 1: First Win */}
              {(() => {
                const unlocked = hasBadge('First Win') || wins > 0;
                return (
                  <div className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                    unlocked
                      ? 'bg-amber-950/20 border-amber-800/60 text-white'
                      : 'bg-slate-950/70 border-slate-800/80 opacity-50'
                  }`}>
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${unlocked ? 'bg-amber-500/20 text-amber-400' : 'bg-slate-800 text-slate-500'}`}>
                        <Trophy className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold">First Win</h4>
                        <p className="text-[11px] text-slate-400">Claim 1st place in a live competitive contest</p>
                      </div>
                    </div>
                    {unlocked && <span className="text-[10px] font-bold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full">Unlocked</span>}
                  </div>
                );
              })()}

              {/* Badge 2: Speed Demon */}
              {(() => {
                const unlocked = hasBadge('Speed Demon') || contestResults.some(r => r.tests_passed >= 3 && r.finish_time > 0 && r.finish_time <= 180);
                return (
                  <div className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                    unlocked
                      ? 'bg-indigo-950/20 border-indigo-800/60 text-white'
                      : 'bg-slate-950/70 border-slate-800/80 opacity-50'
                  }`}>
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${unlocked ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-800 text-slate-500'}`}>
                        <Clock className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold">Speed Demon</h4>
                        <p className="text-[11px] text-slate-400">Solve all test cases under 3 minutes</p>
                      </div>
                    </div>
                    {unlocked && <span className="text-[10px] font-bold text-indigo-300 bg-indigo-500/10 border border-indigo-500/30 px-2 py-0.5 rounded-full">Unlocked</span>}
                  </div>
                );
              })()}

              {/* Badge 3: Efficiency Master */}
              {(() => {
                const unlocked = hasBadge('Efficiency Master') || contestResults.some(r => r.efficiency > 0 && r.efficiency <= 20);
                return (
                  <div className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                    unlocked
                      ? 'bg-emerald-950/20 border-emerald-800/60 text-white'
                      : 'bg-slate-950/70 border-slate-800/80 opacity-50'
                  }`}>
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${unlocked ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-500'}`}>
                        <Cpu className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold">Efficiency Master</h4>
                        <p className="text-[11px] text-slate-400">Score below 20 on the hidden benchmark</p>
                      </div>
                    </div>
                    {unlocked && <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">Unlocked</span>}
                  </div>
                );
              })()}

              {/* Badge 4: Contest Challenger (For all active participants, win or lose) */}
              {(() => {
                const unlocked = totalMatches > 0 || contestResults.length > 0;
                return (
                  <div className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                    unlocked
                      ? 'bg-sky-950/20 border-sky-800/60 text-white'
                      : 'bg-slate-950/70 border-slate-800/80 opacity-50'
                  }`}>
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${unlocked ? 'bg-sky-500/20 text-sky-400' : 'bg-slate-800 text-slate-500'}`}>
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold">Contest Challenger</h4>
                        <p className="text-[11px] text-slate-400">Compete in an official scheduled contest</p>
                      </div>
                    </div>
                    {unlocked && <span className="text-[10px] font-bold text-sky-300 bg-sky-500/10 border border-sky-500/30 px-2 py-0.5 rounded-full">Unlocked</span>}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Recent Contest Submissions */}
          <div className="lg:col-span-2 bg-slate-900/60 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
                <Code className="w-4 h-4 text-indigo-400" /> Recent Contest Submissions
              </h3>

              {loadingHistory ? (
                <div className="py-12 text-center text-slate-500 text-xs">
                  Loading contest history...
                </div>
              ) : contestResults.length === 0 && submissions.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-slate-800 rounded-xl bg-slate-950/40">
                  <Code className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-300">No contest submissions yet</p>
                  <p className="text-[11px] text-slate-500 mt-1 max-w-sm mx-auto">
                    Only contests you participate in and submit solutions to will appear here with your rank, tests passed, and winner details.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {contestResults.map((res) => (
                    <div
                      key={res.id}
                      className="p-3.5 bg-slate-950/80 border border-slate-800/90 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className={`px-2.5 py-1 rounded-lg font-mono font-bold text-[11px] ${
                          res.rank === 1 && res.tests_passed >= 1
                            ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40'
                            : 'bg-slate-800 text-slate-300 border border-slate-700'
                        }`}>
                          {res.rank === 1 ? '🥇 #1' : res.rank === 2 ? '🥈 #2' : res.rank === 3 ? '🥉 #3' : `#${res.rank}`}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white">
                              {res.rooms?.title || (res.rooms?.is_contest ? `Contest #${res.rooms?.code || ''}` : `1v1 Duel #${res.rooms?.code || ''}`)}
                            </span>
                            {res.rooms && !res.rooms.is_contest && (
                              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                                ⚔️ 1v1 Duel
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 font-mono">
                            Tests: <strong className="text-emerald-400">{res.tests_passed}/3</strong> • Eff: {res.efficiency || '--'} • Rating:{' '}
                            <strong className={res.rating_change >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                              {res.rating_change >= 0 ? `+${res.rating_change}` : res.rating_change}
                            </strong>
                          </span>
                        </div>
                      </div>

                      {res.rooms?.code && (
                        <Link
                          to={`/results/${res.rooms.code}`}
                          className="text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                        >
                          View Results & Winner <ArrowRight className="w-3 h-3" />
                        </Link>
                      )}
                    </div>
                  ))}

                  {submissions.map((sub) => (
                    <div
                      key={sub.id}
                      className="p-3 bg-slate-950/80 border border-slate-800/90 rounded-xl flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] ${
                          sub.verdict === 'Accepted'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                            : 'bg-red-500/10 text-red-400 border border-red-500/30'
                        }`}>
                          {sub.verdict}
                        </span>
                        <div>
                          <span className="font-bold text-white block">
                            {sub.rooms?.title || sub.questions?.title || 'Contest Submission'}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            Language: <span className="uppercase text-slate-300">{sub.language}</span> • {new Date(sub.submitted_at).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      <div className="text-right font-mono text-[11px]">
                        <span className="text-emerald-400 font-bold block">
                          {sub.tests_passed}/{sub.total_tests} Tests
                        </span>
                        <span className="text-indigo-400 text-[10px]">
                          Eff: {sub.efficiency_score}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400 mt-4">
              <span>Account: <code className="text-slate-500">{user?.id?.slice(0, 8)}...</code></span>
              <span className="font-mono text-emerald-400">Cloud Sync: Active</span>
            </div>
          </div>
        </div>
        )}

      </div>
    </div>
  );
}
