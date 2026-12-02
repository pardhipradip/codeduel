import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Trophy,
  Calendar,
  Clock,
  Code,
  ShieldAlert,
  ArrowLeft,
  Loader2,
  BellRing,
  Lock
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';

export default function CreateContest() {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();

  const [questions, setQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);

  // Default start time = 2 minutes from now (local datetime-local format)
  const getDefaultLocalDateTime = () => {
    const d = new Date(Date.now() + 2 * 60 * 1000);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const [title, setTitle] = useState('');
  const [selectedQuestionId, setSelectedQuestionId] = useState('');
  const [scheduledStart, setScheduledStart] = useState(getDefaultLocalDateTime());
  const [durationMin, setDurationMin] = useState(30);
  const [language, setLanguage] = useState('any');

  // Anti-cheat settings
  const [antiCheat, setAntiCheat] = useState(true);
  const [maxViolations, setMaxViolations] = useState(3);
  const [violationAction, setViolationAction] = useState('disqualify');
  const [requireFullscreen, setRequireFullscreen] = useState(false);
  const [blockPaste, setBlockPaste] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fetchQuestions = async () => {
    setLoadingQuestions(true);
    try {
      const data = await apiRequest('/api/questions');
      const list = data.questions || [];
      setQuestions(list);
      if (list.length > 0) {
        setSelectedQuestionId(list[0].id);
      }
    } catch (err) {
      console.warn('API /api/questions unreachable, falling back to Supabase:', err.message);
      try {
        const { data: sbQuestions, error: sbErr } = await supabase
          .from('questions')
          .select('id, title, difficulty')
          .order('difficulty', { ascending: true });
        if (sbErr) throw sbErr;
        const list = sbQuestions || [];
        setQuestions(list);
        if (list.length > 0) {
          setSelectedQuestionId(list[0].id);
        }
      } catch (fallbackErr) {
        console.error('Failed to load questions:', fallbackErr);
        setError('Could not load contest problems. Make sure the backend server is running.');
      }
    } finally {
      setLoadingQuestions(false);
    }
  };

  useEffect(() => {
    fetchQuestions();
  }, []);

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 max-w-md space-y-4">
          <Lock className="w-10 h-10 text-red-400 mx-auto" />
          <h2 className="text-lg font-bold text-white">Admin Access Required</h2>
          <p className="text-xs text-slate-400">
            Only Admin / Instructor accounts can host scheduled coding contests.
          </p>
          <Link
            to="/contests"
            className="inline-block px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold"
          >
            View Upcoming Contests
          </Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const isoStart = new Date(scheduledStart).toISOString();
      await apiRequest('/api/rooms/contest', {
        method: 'POST',
        body: JSON.stringify({
          title,
          scheduledStart: isoStart,
          durationMin: parseInt(durationMin),
          entryWindowMin: 5,
          language,
          questionIds: selectedQuestionId ? [selectedQuestionId] : [],
          antiCheat,
          maxViolations: parseInt(maxViolations),
          violationAction,
          requireFullscreen: antiCheat ? requireFullscreen : false,
          blockPaste: antiCheat ? blockPaste : false
        })
      });
      navigate('/contests');
    } catch (err) {
      setError(err.message || 'Failed to schedule contest.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Admin Dashboard
        </Link>

        <div className="border-b border-slate-800 pb-4">
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-amber-400" />
            Host Scheduled Coding Contest
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Schedule an official contest for all students. Students can join only during the first 5 minutes after start time.
          </p>
        </div>

        {/* Info Banner */}
        <div className="p-4 bg-indigo-950/30 border border-indigo-800/50 rounded-2xl flex items-start gap-3 text-xs text-indigo-200">
          <BellRing className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
          <div>
            <strong>Automatic Student Broadcast:</strong> Publishing this contest automatically sends an in-app notification to all registered student accounts with the exact start date and time.
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-950/40 border border-red-800 text-red-300 rounded-xl text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6 bg-slate-900/60 border border-slate-800 p-6 md:p-8 rounded-2xl">
          {/* Contest Title */}
          <div>
            <label className="block text-xs font-bold text-slate-200 mb-1.5">
              Contest Title
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Weekly DSA Challenge #1"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Problem Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-200 mb-1.5 flex items-center gap-1.5">
              <Code className="w-4 h-4 text-indigo-400" /> Contest Problem
            </label>
            {loadingQuestions ? (
              <div className="text-xs text-slate-500 py-2">Loading questions...</div>
            ) : questions.length === 0 ? (
              <div className="flex items-center justify-between bg-slate-950 border border-red-900/50 rounded-xl py-2.5 px-3 text-xs text-red-300">
                <span>No contest problems loaded. Please check backend/database connection.</span>
                <button
                  type="button"
                  onClick={fetchQuestions}
                  className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-semibold"
                >
                  Retry
                </button>
              </div>
            ) : (
              <select
                value={selectedQuestionId}
                onChange={(e) => setSelectedQuestionId(e.target.value)}
                required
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

          {/* Schedule, Duration, Language */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-200 mb-1.5 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-amber-400" /> Start Date & Time
              </label>
              <input
                type="datetime-local"
                required
                value={scheduledStart}
                onChange={(e) => setScheduledStart(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-200 mb-1.5 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-indigo-400" /> Contest Duration
              </label>
              <select
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="10">10 Minutes</option>
                <option value="15">15 Minutes</option>
                <option value="20">20 Minutes</option>
                <option value="30">30 Minutes</option>
                <option value="45">45 Minutes</option>
                <option value="60">60 Minutes</option>
              </select>
            </div>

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
          </div>

          {/* Anti-Cheat Settings */}
          <div className="border-t border-slate-800 pt-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-red-400" />
                <div>
                  <h4 className="text-xs font-bold text-white">Anti-Cheat Enforcement</h4>
                  <p className="text-[11px] text-slate-500">
                    Detects tab switching, window blurring, and clipboard paste during the contest.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={antiCheat}
                onChange={(e) => setAntiCheat(e.target.checked)}
                className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
              />
            </div>

            {antiCheat && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-950/70 p-4 rounded-xl border border-slate-800/80 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Max Violations Allowed</label>
                  <select
                    value={maxViolations}
                    onChange={(e) => setMaxViolations(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg py-1.5 px-2.5 text-white"
                  >
                    <option value="1">1 Strike (Strict)</option>
                    <option value="3">3 Strikes (Standard)</option>
                    <option value="5">5 Strikes (Lenient)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Action on Limit</label>
                  <select
                    value={violationAction}
                    onChange={(e) => setViolationAction(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg py-1.5 px-2.5 text-white"
                  >
                    <option value="disqualify">Auto-Disqualify</option>
                    <option value="flag">Flag for Admin Review</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="reqFull"
                    checked={requireFullscreen}
                    onChange={(e) => setRequireFullscreen(e.target.checked)}
                    className="accent-indigo-600"
                  />
                  <label htmlFor="reqFull" className="text-slate-300 cursor-pointer">
                    Require Fullscreen Mode
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="blkPaste"
                    checked={blockPaste}
                    onChange={(e) => setBlockPaste(e.target.checked)}
                    className="accent-indigo-600"
                  />
                  <label htmlFor="blkPaste" className="text-slate-300 cursor-pointer">
                    Block Clipboard Paste
                  </label>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 transition-all"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Trophy className="w-4 h-4" /> Publish Contest & Notify All Students
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
