import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Swords, Flame } from 'lucide-react';

export default function CountdownModal({ active, onFinish, opponentName = 'Opponent' }) {
  const [count, setCount] = useState(5);

  useEffect(() => {
    if (!active) {
      setCount(5);
      return;
    }

    setCount(5);
    const interval = setInterval(() => {
      setCount((prev) => {
        if (prev === 1) {
          // Trigger celebration on "LET'S GO!"
          confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 }
          });
          return 0; // 0 represents "LET'S GO!"
        }
        if (prev <= 0) {
          clearInterval(interval);
          if (onFinish) onFinish();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [active]);

  if (!active) return null;

  return (
    <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-[100] flex flex-col items-center justify-center p-4 animate-in fade-in duration-300">
      <div className="text-center space-y-6 max-w-md">
        
        {/* Duel Match Banner */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 text-xs font-mono font-bold tracking-wider">
          <Swords className="w-4 h-4 text-indigo-400" />
          1v1 DUEL CHALLENGE ACCEPTED
        </div>

        <p className="text-sm text-slate-400 font-sans">
          Preparing battlefield against <strong className="text-white font-bold">{opponentName}</strong>...
        </p>

        {/* Dynamic Countdown Number */}
        <div className="h-44 flex items-center justify-center">
          {count > 0 ? (
            <div
              key={count}
              className="text-8xl md:text-9xl font-black font-mono tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white via-indigo-300 to-indigo-600 animate-in zoom-in-50 duration-300 drop-shadow-[0_10px_25px_rgba(99,102,241,0.5)]"
            >
              {count}
            </div>
          ) : (
            <div
              key="letsgo"
              className="text-5xl md:text-7xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 animate-in zoom-in-75 duration-300 flex items-center gap-3 drop-shadow-[0_10px_35px_rgba(249,115,22,0.6)]"
            >
              <Flame className="w-12 h-12 text-orange-400 inline" /> LET'S GO!
            </div>
          )}
        </div>

        <p className="text-xs text-slate-500 font-mono tracking-widest uppercase">
          {count > 0 ? 'Syncing compilers & test sandboxes' : 'Entering Combat Arena'}
        </p>

      </div>
    </div>
  );
}
