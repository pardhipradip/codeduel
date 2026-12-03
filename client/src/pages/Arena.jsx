import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import confetti from 'canvas-confetti';
import { 
  Play, 
  Send, 
  Clock, 
  Trophy, 
  Eye, 
  Crown, 
  ShieldAlert, 
  X, 
  CheckCircle2, 
  XCircle, 
  Loader2, 
  Terminal, 
  Users, 
  AlertTriangle,
  RotateCcw,
  Sparkles,
  StopCircle,
  UserX,
  UserPlus,
  Check,
  Flame,
  ArrowRight
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';
import Leaderboard from '../components/Leaderboard';

const STARTER_TEMPLATES = {
  python: `# Python 3.8+ Solution
import sys

def solve():
    input_data = sys.stdin.read().split()
    if not input_data:
        return
    # Write your solution here

if __name__ == '__main__':
    solve()
`,
  c: `// C (GCC 9.2) Solution
#include <stdio.h>
#include <stdlib.h>

int main() {
    // Read input from standard input (stdin)
    
    return 0;
}
`,
  cpp: `// C++ (G++ 9.2) Solution
#include <iostream>
#include <vector>
#include <string>

using namespace std;

int main() {
    ios_base::sync_with_stdio(false);
    cin.tie(NULL);

    // Read input from standard input (cin)

    return 0;
}
`
};

export default function Arena() {
  const { code } = useParams();
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();

  // Room & Problem Data
  const [room, setRoom] = useState(null);
  const [question, setQuestion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Timer State (Server Authoritative)
  const [timeLeftSec, setTimeLeftSec] = useState(null);
  const [matchEnded, setMatchEnded] = useState(false);

  // Editor State (For Players)
  const [language, setLanguage] = useState('python');
  const [sourceCode, setSourceCode] = useState(STARTER_TEMPLATES.python);
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [runResult, setRunResult] = useState(null);
  const [submitResult, setSubmitResult] = useState(null);

  // Spectator State
  const [spectatingUserId, setSpectatingUserId] = useState(null);
  const [spectatorCodeMap, setSpectatorCodeMap] = useState({});

  // Leaderboard & UI Drawers
  const [leaderboard, setLeaderboard] = useState([]);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showHostPanel, setShowHostPanel] = useState(false);
  const [recentNotification, setRecentNotification] = useState('');

  // Outcome Modal State (You Win / Defeat)
  const [outcomeModal, setOutcomeModal] = useState({
    show: false,
    isWinner: false,
    winnerName: ''
  });
  const [rematching, setRematching] = useState(false);

  // Anti-Cheat Engine State
  const [violationCount, setViolationCount] = useState(0);
  const [disqualified, setDisqualified] = useState(false);
  const [selfAborted, setSelfAborted] = useState(false);
  const [disqualifiedModalClosed, setDisqualifiedModalClosed] = useState(false);
  const [antiCheatWarning, setAntiCheatWarning] = useState({
    show: false,
    message: '',
    strikeCount: 0,
    maxViolations: 3
  });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const lastViolationTimeRef = useRef(0);

  // Debounced snapshot broadcaster ref
  const broadcastTimeoutRef = useRef(null);
  const mainChannelRef = useRef(null);

  // 1. Fetch Room, Question & Leaderboard
  const loadRoomState = async () => {
    try {
      const data = await apiRequest(`/api/rooms/${code}`);
      setRoom(data.room);

      // Question for the match
      if (data.room.questions && data.room.questions.length > 0) {
        setQuestion(data.room.questions[0]);
      }

      // If finished, set match ended
      if (data.room.status === 'finished') {
        setMatchEnded(true);
      }

      // Fetch leaderboard
      const lbData = await apiRequest(`/api/rooms/${data.room.id}/leaderboard`);
      setLeaderboard(lbData.leaderboard || []);

      // Check current user member status (disqualification / self-abort / violation count)
      const myMember = data.room.members?.find(m => m.userId === user?.id);
      if (myMember?.disqualified) {
        setDisqualified(true);
      }
      if (myMember?.selfAborted) {
        setSelfAborted(true);
      }
      if (myMember?.violationCount) {
        setViolationCount(myMember.violationCount);
      }

      // If spectator, default to watching the first player
      const players = data.room.members?.filter(m => m.role === 'player') || [];
      if (players.length > 0 && !spectatingUserId) {
        setSpectatingUserId(players[0].userId);
      }
    } catch (err) {
      console.error('Failed to load arena room:', err);
      setError(err.message || 'Could not load match arena.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoomState();
  }, [code]);

  // 2. Server-Authoritative Countdown Clock
  useEffect(() => {
    if (!room || !room.started_at || matchEnded) return;

    const startTimestamp = new Date(room.started_at).getTime();
    const durationMs = (room.duration_min || 30) * 60 * 1000;
    const endTimestamp = startTimestamp + durationMs;

    const tick = () => {
      const now = Date.now();
      const remainingMs = endTimestamp - now;
      const remainingSec = Math.max(0, Math.floor(remainingMs / 1000));
      setTimeLeftSec(remainingSec);

      if (remainingSec <= 0) {
        setMatchEnded(true);
        if (room.is_contest) {
          apiRequest(`/api/rooms/${room.id}/finalize`, { method: 'POST' })
            .then(() => {
              navigate(`/results/${room.code}`);
            })
            .catch(() => {});
        }
      }
    };

    tick();
    const timerInterval = setInterval(tick, 1000);
    return () => clearInterval(timerInterval);
  }, [room, matchEnded]);

  // 3. Supabase Realtime Channels (Room Broadcast & Live Watch)
  useEffect(() => {
    if (!code) return;

    // Public room channel for standings, start/end events
    const mainChannel = supabase
      .channel(`room:${code}`)
      .on('broadcast', { event: 'submission_result' }, ({ payload }) => {
        setRecentNotification(`${payload.username} submitted: ${payload.verdict} (${payload.testsPassed}/${payload.totalTests})`);
        setTimeout(() => setRecentNotification(''), 4000);
        // Refresh standings
        if (room?.id) {
          apiRequest(`/api/rooms/${room.id}/leaderboard`).then(res => {
            setLeaderboard(res.leaderboard || []);
          });
        }
      })
      .on('broadcast', { event: 'match_finished' }, ({ payload }) => {
        setMatchEnded(true);
        const amIWinner = payload.winnerId === user?.id;
        setOutcomeModal({
          show: true,
          isWinner: amIWinner,
          winnerName: payload.winnerName,
          winnerId: payload.winnerId
        });
        if (amIWinner) {
          confetti({ particleCount: 150, spread: 90, origin: { y: 0.5 } });
        }
      })
      .on('broadcast', { event: 'match_ended' }, ({ payload }) => {
        setMatchEnded(true);
        if (payload?.redirectResults || room?.is_contest) {
          navigate(`/results/${code}`);
        }
      })
      .on('broadcast', { event: 'rematch_created' }, ({ payload }) => {
        if (payload.newRoomCode) {
          navigate(`/room/${payload.newRoomCode}`);
        }
      })
      .on('broadcast', { event: 'violation_alert' }, ({ payload }) => {
        setRecentNotification(`⚠️ Strike #${payload.strikeCount}/${payload.maxViolations} on ${payload.username} (${payload.type})`);
        setTimeout(() => setRecentNotification(''), 4500);
        // Real-time zero-latency update of strike count on inspector
        setRoom(prev => {
          if (!prev || !prev.members) return prev;
          return {
            ...prev,
            members: prev.members.map(m =>
              m.userId === payload.userId
                ? {
                    ...m,
                    violationCount: payload.strikeCount,
                    disqualified: payload.strikeCount >= (payload.maxViolations || 3)
                  }
                : m
            )
          };
        });
        loadRoomState();
      })
      .on('broadcast', { event: 'player_disqualified' }, ({ payload }) => {
        setRecentNotification(`🚫 ${payload.username} has been DISQUALIFIED for anti-cheat violations!`);
        setTimeout(() => setRecentNotification(''), 5500);
        setRoom(prev => {
          if (!prev || !prev.members) return prev;
          return {
            ...prev,
            members: prev.members.map(m =>
              m.userId === payload.userId
                ? { ...m, disqualified: true }
                : m
            )
          };
        });
        if (payload.userId === user?.id) {
          setDisqualified(true);
        }
        loadRoomState();
      })
      .on('broadcast', { event: 'student_cancelled' }, ({ payload }) => {
        setRecentNotification(`🚫 ${payload.username}'s contest was cancelled by Admin due to tab switching!`);
        setTimeout(() => setRecentNotification(''), 5500);
        setRoom(prev => {
          if (!prev || !prev.members) return prev;
          return {
            ...prev,
            members: prev.members.map(m =>
              m.userId === payload.userId
                ? { ...m, disqualified: true }
                : m
            )
          };
        });
        if (payload.userId === user?.id) {
          setDisqualified(true);
        }
        loadRoomState();
      })
      .on('broadcast', { event: 'student_aborted' }, ({ payload }) => {
        setRecentNotification(`⚠️ ${payload.username} ended their exam by themselves!`);
        setTimeout(() => setRecentNotification(''), 6000);
        setRoom(prev => {
          if (!prev || !prev.members) return prev;
          return {
            ...prev,
            members: prev.members.map(m =>
              m.userId === payload.userId
                ? { ...m, disqualified: true, selfAborted: true }
                : m
            )
          };
        });
        if (payload.userId === user?.id) {
          setSelfAborted(true);
          setDisqualified(true);
        }
        loadRoomState();
      })
      .subscribe();

    mainChannelRef.current = mainChannel;

    // Background poll room state and leaderboard every 2.5s for real-time inspector updates
    const pollInterval = setInterval(() => {
      loadRoomState();
    }, 2500);

    // Private code watching channel (For host and spectators)
    const watchChannel = supabase
      .channel(`room:${code}:watch`)
      .on('broadcast', { event: 'code_update' }, ({ payload }) => {
        if (payload.userId && payload.code !== undefined) {
          setSpectatorCodeMap(prev => ({
            ...prev,
            [payload.userId]: payload.code
          }));
        }
      })
      .subscribe();

    return () => {
      clearInterval(pollInterval);
      supabase.removeChannel(mainChannel);
      supabase.removeChannel(watchChannel);
    };
  }, [code, room?.id]);

  const broadcastRoomEvent = (event, payload) => {
    const ch = mainChannelRef.current || supabase.channel(`room:${code}`);
    ch.send({
      type: 'broadcast',
      event,
      payload
    });
  };

  // 4. Debounced Code Streaming (Players broadcast snapshot every 1.5 seconds)
  const currentMember = room?.members?.find(m => m.userId === user?.id);
  const isPlayer = currentMember?.role === 'player';
  const isSpectator = currentMember?.role === 'spectator';
  const isHost = room?.host_id === user?.id;
  // In a 1v1 Duel (is_contest = false), the challenger (host_id) is an active player, NOT an Admin Monitor.
  const isContestMonitor = isAdmin || (isHost && Boolean(room?.is_contest));

  // 4b. Anti-Cheat Engine Violation Reporter
  const reportViolation = async (type, durationMs = 0) => {
    if (!room?.anti_cheat || !isPlayer || matchEnded || disqualified) return;

    // Debounce to prevent flooding multiple events within 2 seconds
    const now = Date.now();
    if (now - lastViolationTimeRef.current < 2000) return;
    lastViolationTimeRef.current = now;

    try {
      const res = await apiRequest(`/api/rooms/${room.id}/violation`, {
        method: 'POST',
        body: JSON.stringify({ type, durationMs })
      });

      if (res.antiCheatDisabled) return;

      setViolationCount(res.violationCount);

      const typeLabels = {
        tab_hidden: 'Tab Switch / Backgrounding',
        window_blur: 'Window Focus Lost',
        fullscreen_exit: 'Fullscreen Exited',
        paste: 'Clipboard Paste Blocked',
        copy: 'Clipboard Copy Attempt'
      };

      const label = typeLabels[type] || 'Anti-Cheat Violation';

      if (res.disqualified) {
        setDisqualified(true);
        broadcastRoomEvent('player_disqualified', {
          userId: user.id,
          username: currentMember?.username || 'Contestant',
          reason: 'Exceeded maximum anti-cheat strikes'
        });
      } else {
        setAntiCheatWarning({
          show: true,
          message: `${label} detected! Strike ${res.violationCount} of ${res.maxViolations}.`,
          strikeCount: res.violationCount,
          maxViolations: res.maxViolations
        });
        setTimeout(() => {
          setAntiCheatWarning(prev => ({ ...prev, show: false }));
        }, 5000);

        broadcastRoomEvent('violation_alert', {
          userId: user.id,
          username: currentMember?.username || 'Contestant',
          type,
          strikeCount: res.violationCount,
          maxViolations: res.maxViolations
        });
      }

      // Refresh live standings
      if (room?.id) {
        apiRequest(`/api/rooms/${room.id}/leaderboard`).then(res => {
          setLeaderboard(res.leaderboard || []);
        });
      }
    } catch (err) {
      console.error('Failed to record violation:', err);
    }
  };

  // Fullscreen toggle helper
  const handleEnterFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      }
    } catch (err) {
      console.warn('Fullscreen request denied:', err);
    }
  };

  // Anti-Cheat Event Listeners (Tab visibility, Window blur, Fullscreen exit)
  useEffect(() => {
    if (!room?.anti_cheat || !isPlayer || matchEnded || disqualified) return;

    // 1. Tab visibility listener
    let hiddenStart = null;
    const handleVisibilityChange = () => {
      if (document.hidden) {
        hiddenStart = Date.now();
      } else if (hiddenStart) {
        const duration = Date.now() - hiddenStart;
        hiddenStart = null;
        if (duration > 400) {
          reportViolation('tab_hidden', duration);
        }
      }
    };

    // 2. Window blur listener (with 600ms grace period)
    let blurTimer = null;
    const handleBlur = () => {
      blurTimer = setTimeout(() => {
        reportViolation('window_blur', 600);
      }, 600);
    };
    const handleFocus = () => {
      if (blurTimer) clearTimeout(blurTimer);
    };

    // 3. Fullscreen exit listener
    const handleFullscreenChange = () => {
      const isFull = !!document.fullscreenElement;
      setIsFullscreen(isFull);
      if (room.require_fullscreen && !isFull) {
        reportViolation('fullscreen_exit', 0);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      if (blurTimer) clearTimeout(blurTimer);
    };
  }, [room, isPlayer, matchEnded, disqualified]);

  const handleCodeChange = (newCode) => {
    setSourceCode(newCode || '');

    // Only stream if current user is an active player
    if (isPlayer && !matchEnded) {
      if (broadcastTimeoutRef.current) clearTimeout(broadcastTimeoutRef.current);
      broadcastTimeoutRef.current = setTimeout(() => {
        supabase.channel(`room:${code}:watch`).send({
          type: 'broadcast',
          event: 'code_update',
          payload: {
            userId: user.id,
            code: newCode
          }
        });
      }, 1500);
    }
  };

  // 5. Run Sample Code
  const handleRunSample = async () => {
    if (!question) return;
    setRunning(true);
    setError('');
    setRunResult(null);

    try {
      const data = await apiRequest('/api/run', {
        method: 'POST',
        body: JSON.stringify({
          questionId: question.id,
          sourceCode,
          language
        })
      });
      setRunResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  };

  // 6. Submit Official Solution
  const handleSubmitSolution = async () => {
    if (!question || !room || matchEnded) return;
    setSubmitting(true);
    setError('');
    setSubmitResult(null);

    try {
      const data = await apiRequest('/api/submit', {
        method: 'POST',
        body: JSON.stringify({
          roomId: room.id,
          questionId: question.id,
          sourceCode,
          language
        })
      });
      setSubmitResult(data);

      // Trigger Confetti if Accepted!
      if (data.verdict === 'Accepted') {
        confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
      }

      // Contest Mode: do NOT stop the contest early for other students!
      if (room.is_contest) {
        if (!data.samplePassed) {
          setError('Submission not accepted: Your code must pass the sample (Run) test case first!');
        } else if (data.verdict === 'Accepted' && data.testsPassed === data.totalTests && data.totalTests > 0) {
          // Passed ALL test cases: unlock exam lock, exit fullscreen, and auto-exit student from contest
          setMatchEnded(true);
          if (document.fullscreenElement) {
            document.exitFullscreen?.().catch(() => {});
          }
          setRecentNotification(
            `🎉 All ${data.totalTests}/${data.totalTests} test cases passed! Submission locked in. Exiting exam...`
          );
          setTimeout(() => {
            navigate('/contests');
          }, 1800);
        } else if (data.contestAccepted) {
          setRecentNotification(
            `✅ Submission Recorded (${data.testsPassed}/${data.totalTests} tests passed). Rankings will be published after the contest ends.`
          );
          setTimeout(() => setRecentNotification(''), 6000);
        } else {
          setError('Submission not accepted: At least 1 test case must pass.');
        }
      } else if (data.verdict === 'Accepted' && data.testsPassed === data.totalTests) {
        // 1v1 Duel Mode: Instant Victory!
        await apiRequest(`/api/rooms/${room.id}/finalize`, { method: 'POST' });

        // Broadcast to everyone in the room
        supabase.channel(`room:${code}`).send({
          type: 'broadcast',
          event: 'match_finished',
          payload: {
            winnerId: user.id,
            winnerName: currentMember?.username || 'You'
          }
        });

        setMatchEnded(true);
        setOutcomeModal({
          show: true,
          isWinner: true,
          winnerName: currentMember?.username || 'You',
          winnerId: user.id
        });
      }

      // Broadcast submission update to room channel
      supabase.channel(`room:${code}`).send({
        type: 'broadcast',
        event: 'submission_result',
        payload: {
          username: currentMember?.username || 'Duelist',
          verdict: data.verdict,
          testsPassed: data.testsPassed,
          totalTests: data.totalTests
        }
      });

      // Refresh leaderboard locally
      const lbData = await apiRequest(`/api/rooms/${room.id}/leaderboard`);
      setLeaderboard(lbData.leaderboard || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // 7. Host Ends Match
  const handleHostEndMatch = async () => {
    if (!isContestMonitor || !room) return;
    if (window.confirm('Are you sure you want to end this match for all contestants?')) {
      try {
        await apiRequest(`/api/rooms/${room.id}/end`, { method: 'POST' });
        if (room.is_contest) {
          await apiRequest(`/api/rooms/${room.id}/finalize`, { method: 'POST' });
        }
        setMatchEnded(true);
        supabase.channel(`room:${code}`).send({
          type: 'broadcast',
          event: 'match_ended',
          payload: { redirectResults: !!room.is_contest }
        });
        if (room.is_contest) {
          navigate(`/results/${room.code}`);
        }
      } catch (err) {
        setError(err.message);
      }
    }
  };

  const [friendRequested, setFriendRequested] = useState(false);

  // Rematch action
  const handleRematch = async () => {
    if (!room) return;
    setRematching(true);
    try {
      const data = await apiRequest(`/api/rooms/${room.id}/rematch`, {
        method: 'POST'
      });
      // Broadcast to room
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

  // Add Opponent as Friend
  const handleAddFriend = async (targetUserId) => {
    if (!targetUserId || targetUserId === user?.id) return;
    try {
      await apiRequest('/api/friends/request', {
        method: 'POST',
        body: JSON.stringify({ targetUserId })
      });
      setFriendRequested(true);
    } catch (err) {
      console.error('Friend request error:', err);
    }
  };

  // Student Exam Lock: Back-button block + Unload guard + gesture-based Fullscreen (when required)
  useEffect(() => {
    const isActiveStudent = !isContestMonitor && isPlayer && !matchEnded && !disqualified;
    if (!isActiveStudent) return;

    // Trigger browser fullscreen on first user gesture when fullscreen is required
    const handleFirstGesture = () => {
      if (room?.anti_cheat && room?.require_fullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      }
    };

    // Block browser Back button during active exam
    window.history.pushState(null, '', window.location.href);
    const handlePopState = () => {
      window.history.pushState(null, '', window.location.href);
      setRecentNotification('⚠️ Exam in progress: Use "End Exam" on top-right to leave.');
      setTimeout(() => setRecentNotification(''), 4000);
    };

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isContestMonitor, isPlayer, matchEnded, disqualified, room?.anti_cheat, room?.require_fullscreen]);

  const handleAbortExam = async () => {
    if (!room?.id) return;
    const confirmed = window.confirm(
      'Are you sure you want to End Exam now?\n\nYou will receive reduced marks (-16 Elo penalty) and you CANNOT re-enter this contest.'
    );
    if (!confirmed) return;

    try {
      await apiRequest(`/api/rooms/${room.id}/abort-exam`, { method: 'POST' });
      broadcastRoomEvent('student_aborted', {
        userId: user?.id,
        username: currentMember?.username || 'Student'
      });
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
      setSelfAborted(true);
      setDisqualified(true);
      loadRoomState();
    } catch (err) {
      setError(err.message || 'Failed to end exam.');
    }
  };

  // Format timer MM:SS
  const formatTimer = (seconds) => {
    if (seconds === null) return '--:--';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400 gap-3">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        <p className="text-xs font-mono">Entering match arena #{code}...</p>
      </div>
    );
  }

  const isTimeCritical = timeLeftSec !== null && timeLeftSec < 300 && timeLeftSec > 0;
  const players = room?.members?.filter(m => m.role === 'player') || [];

  return (
    <div className={`${!isContestMonitor ? 'fixed inset-0 z-50' : 'min-h-screen'} bg-slate-950 text-slate-100 flex flex-col overflow-hidden`}>
      
      {/* Top Combat Bar */}
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-2.5 flex items-center justify-between gap-4">
        {/* Left: Room Badge & Problem Info */}
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs font-black text-indigo-400 bg-indigo-950/80 border border-indigo-800/60 px-2.5 py-1 rounded-lg">
            #{room?.code}
          </span>
          <h2 className="text-sm font-bold text-white hidden sm:block">
            {question?.title}
          </h2>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            {question?.difficulty}
          </span>
        </div>

        {/* Center: Live Server Timer */}
        <div className="flex items-center gap-2">
          <div
            className={`flex items-center gap-1.5 px-4 py-1 rounded-xl font-mono text-sm font-black border transition-colors ${
              matchEnded
                ? 'bg-red-950/80 text-red-400 border-red-800'
                : isTimeCritical
                ? 'bg-red-950/50 text-red-400 border-red-800 animate-pulse'
                : 'bg-slate-950 text-white border-slate-800'
            }`}
          >
            <Clock className="w-4 h-4 text-indigo-400" />
            <span>{matchEnded ? 'MATCH FINISHED' : formatTimer(timeLeftSec)}</span>
          </div>
        </div>

        {/* Right: Controls & Role Badge */}
        <div className="flex items-center gap-3">
          {/* Recent Live Alert */}
          {recentNotification && (
            <span className="hidden md:inline-block text-[11px] text-amber-300 bg-amber-950/60 border border-amber-800 px-2.5 py-0.5 rounded-md font-mono animate-pulse">
              ⚡ {recentNotification}
            </span>
          )}

          {/* Leaderboard Drawer Toggle */}
          <button
            onClick={() => setShowLeaderboard(!showLeaderboard)}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 transition-colors flex items-center gap-1.5"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Leaderboard</span>
          </button>

          {/* Host Panel Button (Contest Monitors Only) */}
          {isContestMonitor && (
            <button
              onClick={() => setShowHostPanel(!showHostPanel)}
              className="px-3 py-1.5 bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/40 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5"
            >
              <Crown className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Host Panel</span>
            </button>
          )}

          {/* Strike Counter Pill */}
          {room?.anti_cheat && isPlayer && (
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border flex items-center gap-1 font-bold ${
              violationCount > 0 
                ? 'bg-red-950/60 text-red-400 border-red-800 animate-pulse'
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}>
              <ShieldAlert className="w-3 h-3 text-red-400" /> Strikes: {violationCount}/{room?.max_violations || 3}
            </span>
          )}

          {/* Role Pill */}
          <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/30">
            {isContestMonitor ? 'Admin Monitor' : room?.is_contest ? 'Student Exam' : '1v1 Duel'}
          </span>

          {/* Top-Right End Exam Button (Students Only) */}
          {!isContestMonitor && isPlayer && !matchEnded && !disqualified && (
            <button
              onClick={handleAbortExam}
              className="px-3.5 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-lg shadow-md shadow-red-600/30 transition-colors flex items-center gap-1.5"
            >
              <StopCircle className="w-3.5 h-3.5" />
              End Exam
            </button>
          )}
        </div>
      </header>

      {/* Mandatory Fullscreen Banner */}
      {room?.require_fullscreen && !isFullscreen && isPlayer && !matchEnded && !disqualified && (
        <div className="bg-gradient-to-r from-red-950/90 to-slate-900 border-b border-red-800/80 px-6 py-2.5 flex items-center justify-between text-xs animate-in slide-in-from-top duration-200">
          <div className="flex items-center gap-2 text-red-300 font-semibold">
            <ShieldAlert className="w-4 h-4 text-red-400 animate-pulse" />
            <span>Anti-Cheat Policy: Fullscreen is required for this match.</span>
          </div>
          <button
            onClick={handleEnterFullscreen}
            className="px-3.5 py-1 bg-red-600 hover:bg-red-500 text-white font-bold rounded-lg text-xs transition-all shadow-md shadow-red-600/30"
          >
            Enter Fullscreen Now
          </button>
        </div>
      )}

      {/* Floating Anti-Cheat Warning Toast */}
      {antiCheatWarning.show && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[110] bg-red-950/95 border-2 border-red-500 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-top duration-300 max-w-lg backdrop-blur-md">
          <div className="w-10 h-10 rounded-xl bg-red-600/30 border border-red-500/50 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-6 h-6 text-red-400 animate-bounce" />
          </div>
          <div className="flex-1">
            <div className="text-xs font-bold text-red-200 uppercase tracking-wider flex items-center justify-between">
              <span>Anti-Cheat Strike Alert</span>
              <span className="font-mono text-amber-300 font-black">
                Strike {antiCheatWarning.strikeCount} / {antiCheatWarning.maxViolations}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">{antiCheatWarning.message}</p>
          </div>
          <button onClick={() => setAntiCheatWarning(prev => ({ ...prev, show: false }))} className="text-slate-400 hover:text-white text-xs font-bold px-1">✕</button>
        </div>
      )}

      {/* Disqualification Modal */}
      {disqualified && !disqualifiedModalClosed && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-[120] flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-slate-900 border-2 border-red-600 p-8 rounded-3xl max-w-md text-center space-y-5 shadow-2xl">
            <div className="w-16 h-16 rounded-2xl bg-red-600/20 border border-red-500/40 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-8 h-8 text-red-400 animate-pulse" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white">
                {selfAborted ? 'Exam Ended Early' : 'Contest Ended Due to Tab Switching'}
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                {selfAborted
                  ? 'You ended your exam early. Reduced marks (-16 Elo penalty) apply and you cannot re-enter this contest.'
                  : `Your contest session was cancelled due to tab switching / anti-cheat violations (${room?.max_violations || 3} max strikes). Your solution editor has been locked.`}
              </p>
            </div>
            <div className="pt-2 flex flex-col gap-2">
              <Link
                to={room?.is_contest ? '/contests' : '/dashboard'}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-colors"
              >
                {room?.is_contest ? 'Back to Contests' : 'Back to Dashboard'}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main Arena Workspace */}
      {isContestMonitor ? (
        <div className="flex-1 p-6 md:p-8 max-w-6xl w-full mx-auto space-y-6 overflow-y-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/70 border border-slate-800 p-5 rounded-2xl">
            <div>
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-400" />
                Admin Live Contest Monitor
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Inspect student tab-switching strikes in real time and cancel tests if needed.
              </p>
            </div>
            <button
              onClick={handleHostEndMatch}
              className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-red-600/20"
            >
              <StopCircle className="w-4 h-4" /> End Contest for Everyone
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Real-Time Tab-Switching Inspector */}
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-red-400" />
                  Student Tab-Switching Inspector ({players.length})
                </h3>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                  Live Sync
                </span>
              </div>

              <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                {players.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">No students have joined this contest yet.</p>
                ) : (
                  players.map(p => (
                    <div key={p.userId} className="flex items-center justify-between p-3.5 bg-slate-950 rounded-xl border border-slate-800 text-xs">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{p.username}</span>
                          {p.selfAborted ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-700 font-bold">
                              Ended Exam by Self
                            </span>
                          ) : p.disqualified ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-950/80 text-red-400 border border-red-800 font-bold">
                              Cancelled
                            </span>
                          ) : (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/60 text-emerald-400 border border-emerald-800/50 font-semibold">
                              Active
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-slate-400 mt-1 block">
                          Tab Switches / Strikes:{' '}
                          <strong className={p.violationCount > 0 ? 'text-red-400' : 'text-slate-300'}>
                            {p.violationCount || 0} / {room?.max_violations || 3}
                          </strong>
                        </span>
                      </div>

                      {!p.disqualified && (
                        <button
                          onClick={async () => {
                            if (window.confirm(`Cancel contest for ${p.username} due to tab switching?`)) {
                              await apiRequest(`/api/rooms/${room.id}/cancel-student`, {
                                method: 'POST',
                                body: JSON.stringify({ targetUserId: p.userId })
                              });
                              broadcastRoomEvent('student_cancelled', {
                                userId: p.userId,
                                username: p.username
                              });
                              loadRoomState();
                            }
                          }}
                          className="px-3 py-1.5 bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white rounded-lg border border-red-800 text-[11px] font-bold flex items-center gap-1 transition-colors"
                        >
                          <UserX className="w-3.5 h-3.5" /> Cancel Test
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Right: Live Contest Standings */}
            <div>
              <Leaderboard leaderboard={leaderboard} currentUserId={user?.id} isLive={!matchEnded} />
            </div>
          </div>
        </div>
      ) : (
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden relative">
        
        {/* Left Column: Problem Details (5 Cols) */}
        <div className="lg:col-span-5 border-r border-slate-800 p-6 overflow-y-auto bg-slate-950/90 flex flex-col space-y-6">
          <div>
            <h1 className="text-xl font-extrabold text-white mb-2">{question?.title}</h1>
            <div className="flex flex-wrap gap-1.5">
              {question?.tags?.map(t => (
                <span key={t} className="text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 font-mono">
                  #{t}
                </span>
              ))}
            </div>
          </div>

          <div className="text-xs text-slate-300 leading-relaxed whitespace-pre-line bg-slate-900/40 p-4 rounded-xl border border-slate-800">
            {question?.statement}
          </div>

          <div className="text-xs text-slate-400 space-y-1 font-mono bg-slate-900/20 p-3 rounded-lg border border-slate-800">
            <div>CPU Limit: <strong className="text-white">{question?.time_limit_ms} ms</strong></div>
            <div>Memory Limit: <strong className="text-white">{question?.memory_limit_mb} MB</strong></div>
          </div>
        </div>

        {/* Right Column: Monaco Code Editor or Spectator View (7 Cols) */}
        <div className="lg:col-span-7 flex flex-col overflow-hidden bg-slate-900/60">
          
          {/* Editor Header Bar */}
          <div className="bg-slate-900 border-b border-slate-800 px-4 py-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-semibold">Language:</span>
              <select
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value);
                  setSourceCode(STARTER_TEMPLATES[e.target.value]);
                }}
                disabled={matchEnded}
                className="bg-slate-950 border border-slate-800 text-white text-xs font-semibold rounded-lg px-2.5 py-1"
              >
                <option value="python">Python (3.8.1)</option>
                <option value="c">C (GCC 9.2)</option>
                <option value="cpp">C++ (G++ 9.2)</option>
              </select>
            </div>

            {!matchEnded && (
              <button
                onClick={() => setSourceCode(STARTER_TEMPLATES[language])}
                className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            )}
          </div>

          {/* Monaco Editor Component */}
          <div 
            className="flex-1 min-h-[300px] border-b border-slate-800 relative"
            onPaste={(e) => {
              if (room?.anti_cheat && room?.block_paste && isPlayer && !matchEnded && !disqualified) {
                e.preventDefault();
                reportViolation('paste', 0);
              }
            }}
            onKeyDownCapture={(e) => {
              if (room?.anti_cheat && room?.block_paste && isPlayer && !matchEnded && !disqualified) {
                if ((e.ctrlKey || e.metaKey) && (e.key === 'v' || e.key === 'V')) {
                  e.preventDefault();
                  e.stopPropagation();
                  reportViolation('paste', 0);
                }
              }
            }}
          >
            <Editor
              height="100%"
              language={language === 'c' || language === 'cpp' ? 'cpp' : 'python'}
              value={sourceCode}
              onChange={handleCodeChange}
              theme="vs-dark"
              options={{
                fontSize: 13,
                fontFamily: 'Fira Code, Menlo, Monaco, monospace',
                minimap: { enabled: false },
                readOnly: matchEnded || disqualified,
                automaticLayout: true
              }}
            />
          </div>

          {/* Action Bar (Players Only) */}
          {!isSpectator && (
            <div className="bg-slate-900 px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-mono text-slate-500">
                {disqualified
                  ? 'Locked: Disqualified due to anti-cheat strikes'
                  : matchEnded
                  ? 'Submissions locked: Match Ended'
                  : 'Live Sandboxed Compilation'}
              </span>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleRunSample}
                  disabled={running || submitting || matchEnded || disqualified}
                  className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 transition-colors flex items-center gap-1.5"
                >
                  {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 text-indigo-400" />}
                  Run Sample
                </button>

                <button
                  onClick={handleSubmitSolution}
                  disabled={running || submitting || matchEnded || disqualified}
                  className="px-5 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-md shadow-emerald-600/30 transition-colors flex items-center gap-1.5"
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  Submit Solution
                </button>
              </div>
            </div>
          )}

          {/* Bottom Results Drawer */}
          <div className="h-44 bg-slate-950 p-4 overflow-y-auto text-xs font-mono">
            {error && (
              <div className="p-2.5 bg-red-950/40 border border-red-800 text-red-300 rounded-lg mb-2">
                {error}
              </div>
            )}

            {runResult && (
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className={`font-bold flex items-center gap-1 ${runResult.passed ? 'text-emerald-400' : 'text-red-400'}`}>
                    {runResult.passed ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                    Sample {runResult.passed ? 'Passed' : 'Failed'} ({runResult.status})
                  </span>
                  <span className="text-slate-500">•</span>
                  <span className="text-slate-400">{runResult.timeMs} ms</span>
                  <span className="text-slate-500">•</span>
                  <span className="text-slate-400">{runResult.memoryKb} KB</span>
                </div>
                <div className="text-slate-400 mt-2">
                  Output: <code className="text-white">{runResult.stdout}</code>
                </div>
              </div>
            )}

            {submitResult && (
              <div className="space-y-2">
                <div className="flex items-center justify-between p-2.5 rounded-lg border bg-slate-900">
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-black ${submitResult.verdict === 'Accepted' ? 'text-emerald-400' : 'text-red-400'}`}>
                      {submitResult.verdict}
                    </span>
                    <span className="text-slate-400">({submitResult.testsPassed}/{submitResult.totalTests} tests)</span>
                  </div>
                  <div className="text-indigo-400 font-bold">
                    Efficiency Score: {submitResult.efficiencyScore}
                  </div>
                </div>
              </div>
            )}

            {!runResult && !submitResult && !running && !submitting && (
              <p className="text-slate-600 text-center py-6">
                {isSpectator 
                  ? 'Spectating mode: You are watching live code updates.' 
                  : 'Run sample to test locally or Submit solution to climb the live leaderboard!'}
              </p>
            )}
          </div>

        </div>

      </div>
      )}

      {/* Leaderboard Modal / Drawer Overlay */}
      {showLeaderboard && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden relative">
            <button
              onClick={() => setShowLeaderboard(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
            <Leaderboard leaderboard={leaderboard} currentUserId={user?.id} isLive={!matchEnded} />
          </div>
        </div>
      )}

      {/* Host Admin Panel Modal */}
      {showHostPanel && isContestMonitor && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl relative space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-400" /> Host Referee Controls
              </h3>
              <button onClick={() => setShowHostPanel(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Student Tab-Switching Inspector
                </h4>
                <button
                  onClick={loadRoomState}
                  className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold"
                >
                  Refresh Counts
                </button>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {players.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3 text-center">No students have joined yet.</p>
                ) : (
                  players.map(p => (
                    <div key={p.userId} className="flex items-center justify-between p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{p.username}</span>
                          {p.selfAborted ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-700 font-bold">
                              Ended Exam by Self
                            </span>
                          ) : p.disqualified ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-950/80 text-red-400 border border-red-800 font-bold">
                              Cancelled
                            </span>
                          ) : (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/60 text-emerald-400 border border-emerald-800/50 font-semibold">
                              Active
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-slate-400 mt-0.5 block">
                          Tab Switches / Strikes:{' '}
                          <strong className={p.violationCount > 0 ? 'text-red-400' : 'text-slate-300'}>
                            {p.violationCount || 0} / {room.max_violations || 3}
                          </strong>
                        </span>
                      </div>
                      {p.userId !== user.id && !p.disqualified && (
                        <button
                          onClick={async () => {
                            if (window.confirm(`Cancel contest for ${p.username} due to tab switching?`)) {
                              await apiRequest(`/api/rooms/${room.id}/cancel-student`, {
                                method: 'POST',
                                body: JSON.stringify({ targetUserId: p.userId })
                              });
                              broadcastRoomEvent('student_cancelled', {
                                userId: p.userId,
                                username: p.username
                              });
                              loadRoomState();
                            }
                          }}
                          className="px-3 py-1.5 bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white rounded-lg border border-red-800 text-[11px] font-bold flex items-center gap-1 transition-colors"
                        >
                          <UserX className="w-3.5 h-3.5" /> Cancel Test
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="pt-4 border-t border-slate-800">
                <button
                  onClick={handleHostEndMatch}
                  className="w-full py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-600/30"
                >
                  <StopCircle className="w-4 h-4" /> End Match for Everyone
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dramatic Instant Win / Defeat Modal */}
      {outcomeModal.show && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center shadow-2xl relative overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Glow background */}
            <div className={`absolute top-0 left-1/2 -translate-x-1/2 w-48 h-48 rounded-full blur-3xl pointer-events-none ${
              outcomeModal.isWinner ? 'bg-amber-500/20' : 'bg-red-500/20'
            }`} />

            {/* Icon */}
            <div className="inline-flex p-4 rounded-3xl mb-4 relative z-10">
              {outcomeModal.isWinner ? (
                <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl shadow-xl shadow-amber-500/20">
                  <Trophy className="w-14 h-14 text-amber-400 animate-bounce" />
                </div>
              ) : (
                <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-2xl shadow-xl shadow-red-500/20">
                  <XCircle className="w-14 h-14 text-red-400" />
                </div>
              )}
            </div>

            {/* Title */}
            <h2 className={`text-3xl md:text-4xl font-black mb-2 relative z-10 ${
              outcomeModal.isWinner 
                ? 'text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500'
                : 'text-red-400'
            }`}>
              {outcomeModal.isWinner ? 'YOU WIN!' : 'DEFEAT'}
            </h2>

            <p className="text-xs text-slate-400 max-w-xs mx-auto mb-6 relative z-10 leading-relaxed">
              {outcomeModal.isWinner
                ? 'Flawless execution! You passed all test cases first and won the match.'
                : `${outcomeModal.winnerName} solved all test cases first and claimed 1st place!`}
            </p>

            {/* Actions */}
            <div className="space-y-2.5 relative z-10">
              <button
                onClick={() => navigate(`/results/${code}`)}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 transition-all"
              >
                <Trophy className="w-4 h-4 text-amber-300" /> View Full Results & Rating Updates
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleRematch}
                  disabled={rematching}
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors shadow-md shadow-emerald-600/20"
                >
                  {rematching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                  Rematch
                </button>

                <button
                  onClick={() => navigate('/lobby')}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-xl text-xs transition-colors"
                >
                  Return to Lobby
                </button>
              </div>

              {/* Add Winner as Friend (if defeated) */}
              {!outcomeModal.isWinner && outcomeModal.winnerId && outcomeModal.winnerId !== user?.id && (
                <button
                  onClick={() => handleAddFriend(outcomeModal.winnerId)}
                  disabled={friendRequested}
                  className="w-full py-2 bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors mt-2"
                >
                  {friendRequested ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> Friend Request Sent
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5 text-indigo-400" /> Add {outcomeModal.winnerName} as Friend
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Match Ended Announcement Overlay (Fallback when modal closed) */}
      {matchEnded && !outcomeModal.show && (
        <div className="fixed bottom-6 right-6 z-40 bg-indigo-950/90 border border-indigo-700/80 p-4 rounded-2xl shadow-2xl flex items-center gap-4">
          <div>
            <h4 className="text-xs font-bold text-white">Match has Ended!</h4>
            <p className="text-[11px] text-slate-300">Submissions are frozen. View the final standings.</p>
          </div>
          <button
            onClick={() => navigate(`/results/${code}`)}
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg text-xs"
          >
            View Results
          </button>
        </div>
      )}

    </div>
  );
}
