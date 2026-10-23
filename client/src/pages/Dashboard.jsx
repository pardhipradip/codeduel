import React from 'react';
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
  Play
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user, profile } = useAuth();

  const rating = profile?.rating ?? 1000;
  const wins = profile?.wins ?? 0;
  const losses = profile?.losses ?? 0;
  const totalMatches = wins + losses;
  const winRate = totalMatches > 0 ? Math.round((wins / totalMatches) * 100) : 0;
  const username = profile?.username || user?.email?.split('@')[0] || 'Duelist';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-6">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-indigo-950/70 via-slate-900 to-slate-900 border border-indigo-900/40 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-mono mb-3">
              <Flame className="w-3.5 h-3.5 text-indigo-400" /> Active Duelist
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              Welcome back, <span className="text-indigo-400">{username}</span>!
            </h1>
            <p className="text-xs md:text-sm text-slate-400 mt-1">
              Your match statistics and performance logs are synchronized with Supabase cloud.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/practice"
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-emerald-600/30 transition-all"
            >
              <Code className="w-4 h-4" />
              Solo Practice
            </Link>
            <Link
              to="/lobby"
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all"
            >
              <Swords className="w-4 h-4" />
              Multiplayer Lobby
            </Link>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {/* Rating */}
          <div className="bg-slate-900/70 border border-slate-800 p-5 rounded-xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400 font-medium">Elo Rating</span>
              <Trophy className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-2xl font-black text-white">{rating}</p>
            <p className="text-[11px] text-slate-500 mt-1">Baseline: 1000</p>
          </div>

          {/* Wins */}
          <div className="bg-slate-900/70 border border-slate-800 p-5 rounded-xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400 font-medium">Victories</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl font-black text-emerald-400">{wins}</p>
            <p className="text-[11px] text-slate-500 mt-1">First-place finishes</p>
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
            <p className="text-[11px] text-slate-500 mt-1">{totalMatches} total duels</p>
          </div>
        </div>

        {/* Dashboard Sections Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Badges and Achievements */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <Award className="w-4 h-4 text-indigo-400" /> Badges & Achievements
            </h3>
            <div className="space-y-3">
              <div className="p-3 bg-slate-950/70 border border-slate-800/80 rounded-xl flex items-center gap-3">
                <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg">
                  <Flame className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">First Duel</h4>
                  <p className="text-[11px] text-slate-400">Complete your first match in CodeDuel</p>
                </div>
              </div>

              <div className="p-3 bg-slate-950/70 border border-slate-800/80 rounded-xl flex items-center gap-3 opacity-60">
                <div className="p-2 bg-slate-800 text-slate-400 rounded-lg">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-300">5-Win Streak</h4>
                  <p className="text-[11px] text-slate-500">Win 5 consecutive live matches</p>
                </div>
              </div>

              <div className="p-3 bg-slate-950/70 border border-slate-800/80 rounded-xl flex items-center gap-3 opacity-60">
                <div className="p-2 bg-slate-800 text-slate-400 rounded-lg">
                  <Code className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-300">Speed Demon</h4>
                  <p className="text-[11px] text-slate-500">Solve all test cases under 3 minutes</p>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Match Log */}
          <div className="lg:col-span-2 bg-slate-900/60 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
                <Code className="w-4 h-4 text-indigo-400" /> Recent Submission Logs
              </h3>
              <div className="text-center py-12 border border-dashed border-slate-800 rounded-xl bg-slate-950/40">
                <Code className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-300">No match submissions yet</p>
                <p className="text-[11px] text-slate-500 mt-1 max-w-sm mx-auto">
                  When you participate in matches, your verdict, language, execution time, and efficiency scores will be logged here.
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
              <span>Account ID: <code className="text-slate-500">{user?.id?.slice(0, 8)}...</code></span>
              <span className="font-mono text-emerald-400">Cloud Sync: Active</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
