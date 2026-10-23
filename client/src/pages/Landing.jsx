import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Swords, 
  Terminal, 
  ShieldCheck, 
  Eye, 
  Trophy, 
  Zap, 
  Cloud, 
  Cpu, 
  CheckCircle2,
  ArrowRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Landing() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-20 px-6 border-b border-slate-800/80">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(99,102,241,0.25),rgba(255,255,255,0))]" />
        
        <div className="max-w-5xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-medium mb-6">
            <Zap className="w-3.5 h-3.5 text-indigo-400" />
            Live Multiplayer Competitive Programming Platform
          </div>

          <h1 className="text-4xl md:text-6xl font-black tracking-tight text-white mb-6">
            Compete. Code. <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">Conquer.</span>
          </h1>

          <p className="text-base md:text-lg text-slate-400 max-w-2xl mx-auto mb-8 leading-relaxed">
            Duel your peers in real-time coding matches. Code in C, C++, or Python inside an isolated cloud sandbox, ranked dynamically by correctness, speed, and memory efficiency.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link
              to={user ? "/dashboard" : "/auth?mode=signup"}
              className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl shadow-lg shadow-indigo-600/30 hover:shadow-indigo-500/40 transition-all flex items-center gap-2 text-sm"
            >
              {user ? "Go to Dashboard" : "Start Dueling Now"}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#features"
              className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold rounded-xl border border-slate-800 transition-colors text-sm"
            >
              Explore Architecture
            </a>
          </div>

          {/* Supported Languages Banner */}
          <div className="mt-12 pt-8 border-t border-slate-900 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-400 font-mono">
            <span className="text-slate-500 font-sans">Supported Sandbox Runtimes:</span>
            <span className="px-3 py-1 bg-slate-900 border border-slate-800 rounded-md text-emerald-400">
              C (GCC 11)
            </span>
            <span className="px-3 py-1 bg-slate-900 border border-slate-800 rounded-md text-sky-400">
              C++ (G++ 17)
            </span>
            <span className="px-3 py-1 bg-slate-900 border border-slate-800 rounded-md text-amber-400">
              Python (3.10)
            </span>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-20 px-6 max-w-6xl mx-auto w-full">
        <div className="text-center mb-16">
          <h2 className="text-2xl md:text-3xl font-extrabold text-white mb-3">
            Engineered for Fair, Real-Time Combat
          </h2>
          <p className="text-sm text-slate-400 max-w-xl mx-auto">
            Everything runs on enterprise-grade free cloud services with zero local server reliance.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Feature 1 */}
          <div className="bg-slate-900/60 border border-slate-800 p-6 rounded-2xl">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-4">
              <Cpu className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white mb-2">Cloud Sandbox</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Untrusted code is executed inside isolated Docker containers with strict 2-second CPU & 128 MB RAM limits.
            </p>
          </div>

          {/* Feature 2 */}
          <div className="bg-slate-900/60 border border-slate-800 p-6 rounded-2xl">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 text-red-400 flex items-center justify-center mb-4">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white mb-2">Anti-Cheat Mode</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Instant detection of tab switches, window blurs, fullscreen exit, and clipboard paste with automated penalties.
            </p>
          </div>

          {/* Feature 3 */}
          <div className="bg-slate-900/60 border border-slate-800 p-6 rounded-2xl">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-4">
              <Eye className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white mb-2">Live Spectator View</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Hosts and viewers can observe contestants' code streaming in real time across secure WebSocket channels.
            </p>
          </div>

          {/* Feature 4 */}
          <div className="bg-slate-900/60 border border-slate-800 p-6 rounded-2xl">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center mb-4">
              <Trophy className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white mb-2">Elo Rating Engine</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Automatic ranking using tests passed, time, and empirical benchmark efficiency with dynamic post-match rating updates.
            </p>
          </div>
        </div>
      </section>

      {/* Cloud Architecture Showcase */}
      <section className="py-16 px-6 bg-slate-900/40 border-t border-slate-800/80">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-2 text-indigo-400 text-xs font-mono mb-2 uppercase tracking-wider">
            <Cloud className="w-4 h-4" /> 100% Free Cloud Infrastructure
          </div>
          <h2 className="text-2xl font-bold text-white mb-6">Built Exclusively on Cloud Services</h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl">
              <span className="font-bold text-indigo-400 block mb-1">PaaS • Vercel</span>
              <p className="text-slate-400">Global edge CDN delivering the React frontend, Monaco editor, and instant UI state.</p>
            </div>
            <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl">
              <span className="font-bold text-emerald-400 block mb-1">DBaaS • Supabase</span>
              <p className="text-slate-400">PostgreSQL with Row Level Security, user authentication, and live WebSockets.</p>
            </div>
            <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl">
              <span className="font-bold text-sky-400 block mb-1">PaaS • Render</span>
              <p className="text-slate-400">Node.js Express backend acting as the authoritative judging referee and rate limiter.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-6 px-6 text-center text-xs text-slate-500">
        CodeDuel &copy; 2026 &bull; Cloud Computing College Project &bull; 0 Local Server Dependency
      </footer>
    </div>
  );
}
