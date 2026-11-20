import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { 
  Swords, 
  ShieldAlert, 
  Settings, 
  Clock, 
  Users, 
  Code, 
  Trophy, 
  ArrowLeft,
  Loader2,
  Check,
  UserCheck
} from 'lucide-react';
import { apiRequest } from '../lib/api';

export default function CreateRoom() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const friendId = searchParams.get('friendId');
  const friendName = searchParams.get('friendName');

  // Questions from database
  const [questions, setQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);

  // Form states
  const [selectedQuestionId, setSelectedQuestionId] = useState('');
  const [language, setLanguage] = useState('any');
  const [maxPlayers, setMaxPlayers] = useState(friendId ? 2 : 4);
  const [durationMin, setDurationMin] = useState(30);
  const [isPublic, setIsPublic] = useState(friendId ? false : true);
  const [criteria, setCriteria] = useState(['tests', 'efficiency', 'time']);

  // Anti-cheat settings
  const [antiCheat, setAntiCheat] = useState(false);
  const [maxViolations, setMaxViolations] = useState(3);
  const [violationAction, setViolationAction] = useState('disqualify');
  const [requireFullscreen, setRequireFullscreen] = useState(false);
  const [blockPaste, setBlockPaste] = useState(false);
  const [penaltySeconds, setPenaltySeconds] = useState(60);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Fetch questions to populate problem dropdown
  useEffect(() => {
    async function fetchQuestions() {
      try {
        const data = await apiRequest('/api/questions');
        setQuestions(data.questions || []);
        if (data.questions && data.questions.length > 0) {
          setSelectedQuestionId(data.questions[0].id);
        }
      } catch (err) {
        console.error('Failed to load questions:', err);
      } finally {
        setLoadingQuestions(false);
      }
    }
    fetchQuestions();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const payload = {
        language,
        maxPlayers: parseInt(maxPlayers),
        criteria,
        durationMin: parseInt(durationMin),
        isPublic,
        questionIds: selectedQuestionId ? [selectedQuestionId] : [],
        antiCheat,
        maxViolations: parseInt(maxViolations),
        violationAction,
        requireFullscreen,
        blockPaste,
        penaltySeconds: parseInt(penaltySeconds)
      };

      const res = await apiRequest('/api/rooms', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      // If this was an invite to a friend, send the duel challenge notification
      if (friendId) {
        await apiRequest('/api/friends/duel-invite', {
          method: 'POST',
          body: JSON.stringify({
            targetUserId: friendId,
            roomId: res.room.id,
            roomCode: res.room.code
          })
        });
        navigate(`/room/${res.room.code}?duelTarget=${encodeURIComponent(friendName)}`);
      } else {
        navigate(`/room/${res.room.code}`);
      }
    } catch (err) {
      console.error('Failed to create room:', err);
      setError(err.message || 'Could not create room.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        
        {/* Back navigation */}
        <Link
          to="/lobby"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Lobby
        </Link>

        {/* Header */}
        <div className="border-b border-slate-800 pb-4">
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <Settings className="w-6 h-6 text-indigo-400" />
            {friendName ? `1v1 Duel Challenge vs ${friendName}` : 'Create Match Room'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {friendName 
              ? `Configure match settings for your direct duel against ${friendName}.`
              : 'Configure rules, problem sets, duration, and anti-cheat enforcement for your duel.'}
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-950/40 border border-red-800 text-red-300 rounded-xl text-xs">
            {error}
          </div>
        )}

        {/* Room Configuration Form */}
        <form onSubmit={handleSubmit} className="space-y-6 bg-slate-900/60 border border-slate-800 p-6 md:p-8 rounded-2xl">
          
          {/* 1. Problem Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-200 mb-1.5 flex items-center gap-1.5">
              <Code className="w-4 h-4 text-indigo-400" /> Coding Challenge
            </label>
            {loadingQuestions ? (
              <div className="text-xs text-slate-500 py-2">Loading questions...</div>
            ) : (
              <select
                value={selectedQuestionId}
                onChange={(e) => setSelectedQuestionId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                {questions.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.title} ({q.difficulty})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* 2. Language & Player Limit Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-200 mb-1.5">
                Allowed Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="any">Any (C, C++, Python)</option>
                <option value="python">Python Only</option>
                <option value="cpp">C++ Only</option>
                <option value="c">C Only</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-200 mb-1.5 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-indigo-400" /> Max Players
              </label>
              {friendId ? (
                <div className="w-full bg-slate-950/80 border border-indigo-900/50 rounded-xl py-2.5 px-3 text-xs text-indigo-300 font-bold flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-emerald-400" /> 2 Players (Fixed for 1v1 Duel)
                </div>
              ) : (
                <select
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="2">2 Players (1v1 Duel)</option>
                  <option value="3">3 Players</option>
                  <option value="4">4 Players</option>
                  <option value="6">6 Players</option>
                  <option value="8">8 Players</option>
                  <option value="10">10 Players (Classroom Battle)</option>
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-200 mb-1.5 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-indigo-400" /> Match Duration
              </label>
              <select
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="10">10 Minutes (Blitz)</option>
                <option value="15">15 Minutes</option>
                <option value="20">20 Minutes</option>
                <option value="30">30 Minutes (Standard)</option>
                <option value="45">45 Minutes</option>
                <option value="60">60 Minutes</option>
              </select>
            </div>
          </div>

          {/* 3. Visibility */}
          <div>
            <label className="block text-xs font-bold text-slate-200 mb-2">
              Room Privacy
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsPublic(true)}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  isPublic
                    ? 'bg-indigo-950/40 border-indigo-500 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="font-bold text-xs flex items-center justify-between">
                  Public Room {isPublic && <Check className="w-4 h-4 text-indigo-400" />}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Listed in the lobby for anyone to join</div>
              </button>

              <button
                type="button"
                onClick={() => setIsPublic(false)}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  !isPublic
                    ? 'bg-indigo-950/40 border-indigo-500 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="font-bold text-xs flex items-center justify-between">
                  Private Room {!isPublic && <Check className="w-4 h-4 text-indigo-400" />}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">Accessible only with 6-character code</div>
              </button>
            </div>
          </div>

          {/* 4. Winning Criteria Chain */}
          <div>
            <label className="block text-xs font-bold text-slate-200 mb-1 flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-400" /> Ranking Engine Priority Order
            </label>
            <p className="text-[11px] text-slate-400 mb-2">
              Default automated tiebreaker chain: Tests Passed → Efficiency (CPU + RAM) → Submission Time.
            </p>
            <div className="flex items-center gap-2 text-xs font-mono bg-slate-950 p-3 rounded-xl border border-slate-800 text-slate-300">
              <span className="px-2 py-1 bg-indigo-950 text-indigo-300 border border-indigo-800 rounded">1. Tests Passed</span>
              <span>→</span>
              <span className="px-2 py-1 bg-indigo-950 text-indigo-300 border border-indigo-800 rounded">2. Efficiency (Benchmark)</span>
              <span>→</span>
              <span className="px-2 py-1 bg-indigo-950 text-indigo-300 border border-indigo-800 rounded">3. Time Taken</span>
            </div>
          </div>

          {/* 5. Anti-Cheat Settings (Section 8) */}
          <div className="pt-4 border-t border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-red-400" /> Anti-Cheat Mode
                </h3>
                <p className="text-[11px] text-slate-400">
                  Detects tab switching, window blurring, and clipboard paste with automated penalties.
                </p>
              </div>
              <input
                type="checkbox"
                checked={antiCheat}
                onChange={(e) => setAntiCheat(e.target.checked)}
                className="w-5 h-5 accent-indigo-600 rounded cursor-pointer"
              />
            </div>

            {antiCheat && (
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Strike Limit</label>
                    <select
                      value={maxViolations}
                      onChange={(e) => setMaxViolations(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-white"
                    >
                      <option value="1">Strict (1 Strike)</option>
                      <option value="3">Standard (3 Strikes)</option>
                      <option value="5">Relaxed (5 Strikes)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Action on Limit</label>
                    <select
                      value={violationAction}
                      onChange={(e) => setViolationAction(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-white"
                    >
                      <option value="disqualify">Auto-Disqualify Player</option>
                      <option value="penalty">Time Penalty (+60s per strike)</option>
                      <option value="flag">Flag Violations for Host Only</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-6 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={requireFullscreen}
                      onChange={(e) => setRequireFullscreen(e.target.checked)}
                      className="accent-indigo-600"
                    />
                    <span className="text-slate-300">Require Fullscreen</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={blockPaste}
                      onChange={(e) => setBlockPaste(e.target.checked)}
                      className="accent-indigo-600"
                    />
                    <span className="text-slate-300">Block Clipboard Paste</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Submit Action */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 transition-all mt-4"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : friendName ? (
              <>
                <Swords className="w-4 h-4" /> Send Duel Challenge to {friendName}
              </>
            ) : (
              <>
                <Swords className="w-4 h-4" /> Create Room & Enter Waiting Room
              </>
            )}
          </button>
        </form>

      </div>
    </div>
  );
}
