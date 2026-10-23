import React from 'react';
import { Trophy, Clock, Cpu, CheckCircle2, XCircle, Crown, ShieldAlert } from 'lucide-react';

export default function Leaderboard({ leaderboard = [], currentUserId, isLive = true }) {
  const formatTime = (seconds) => {
    if (!seconds || seconds >= 900000) return '--';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
  };

  const getRankBadge = (rank) => {
    if (rank === 1) return <span className="text-base">🥇</span>;
    if (rank === 2) return <span className="text-base">🥈</span>;
    if (rank === 3) return <span className="text-base">🥉</span>;
    return <span className="font-mono text-slate-400 font-bold">#{rank}</span>;
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
      <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/80">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-400" />
          <h3 className="font-bold text-sm text-white">Live Match Standings</h3>
        </div>
        {isLive && (
          <span className="flex items-center gap-1.5 text-[10px] uppercase font-mono tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] text-slate-500 font-mono bg-slate-950/40 uppercase">
              <th className="py-2.5 px-4 w-12 text-center">Rank</th>
              <th className="py-2.5 px-4">Duelist</th>
              <th className="py-2.5 px-4 text-center">Tests</th>
              <th className="py-2.5 px-4 text-center">Efficiency</th>
              <th className="py-2.5 px-4 text-center">Time</th>
              <th className="py-2.5 px-4 text-right">Verdict</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-mono">
            {leaderboard.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500 text-xs font-sans">
                  No submissions yet. Start coding to claim #1!
                </td>
              </tr>
            ) : (
              leaderboard.map((player) => {
                const isMe = player.userId === currentUserId;
                const isDisqualified = player.disqualified;

                return (
                  <tr
                    key={player.userId}
                    className={`transition-colors ${
                      isMe 
                        ? 'bg-indigo-950/40 text-white font-semibold' 
                        : 'hover:bg-slate-800/40 text-slate-300'
                    }`}
                  >
                    {/* Rank */}
                    <td className="py-3 px-4 text-center font-bold">
                      {isDisqualified ? (
                        <span className="text-red-400 text-xs">DQ</span>
                      ) : (
                        getRankBadge(player.rank)
                      )}
                    </td>

                    {/* Duelist Name */}
                    <td className="py-3 px-4 font-sans">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white text-xs">
                          {player.username} {isMe && '(You)'}
                        </span>
                        {player.isHost && (
                          <span title="Host" className="text-amber-400">
                            <Crown className="w-3 h-3 inline" />
                          </span>
                        )}
                        {player.violationCount > 0 && (
                          <span className="text-[10px] text-red-400 bg-red-950/50 border border-red-900 px-1 rounded flex items-center gap-0.5">
                            <ShieldAlert className="w-2.5 h-2.5" /> {player.violationCount}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono block">
                        Rating: {player.rating}
                      </span>
                    </td>

                    {/* Tests Passed */}
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          player.testsPassed > 0
                            ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/60'
                            : 'text-slate-500'
                        }`}
                      >
                        {player.testsPassed}/{player.totalTests || 3}
                      </span>
                    </td>

                    {/* Efficiency Score */}
                    <td className="py-3 px-4 text-center">
                      {player.efficiencyScore < 9000 ? (
                        <span className="text-indigo-400 font-bold">
                          {player.efficiencyScore}
                        </span>
                      ) : (
                        <span className="text-slate-600">--</span>
                      )}
                    </td>

                    {/* Time Taken */}
                    <td className="py-3 px-4 text-center text-slate-400">
                      {formatTime(player.finishTimeSec)}
                    </td>

                    {/* Verdict */}
                    <td className="py-3 px-4 text-right">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                          player.verdict === 'Accepted'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                            : player.verdict === 'Pending'
                            ? 'text-slate-500'
                            : 'bg-red-500/10 text-red-400 border border-red-500/30'
                        }`}
                      >
                        {player.verdict}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
