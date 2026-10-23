import React, { useState } from 'react';
import { Swords, CheckCircle2, Server, Globe, Database, ShieldAlert } from 'lucide-react';

export default function App() {
  const [serverStatus, setServerStatus] = useState(null);
  const [loading, setLoading] = useState(false);

  const checkBackendHealth = async () => {
    setLoading(true);
    setServerStatus(null);
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const res = await fetch(`${apiUrl}/api/health`);
      const data = await res.json();
      setServerStatus({ success: true, data });
    } catch (err) {
      setServerStatus({
        success: false,
        error: 'Could not connect to Express server. Is it running on port 5000?'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600 rounded-lg shadow-lg shadow-indigo-500/30">
            <Swords className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              CodeDuel <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">v1.0</span>
            </h1>
            <p className="text-xs text-slate-400">Cloud Real-Time Competitive Coding</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-3 py-1.5 rounded-full">
          <CheckCircle2 className="w-4 h-4" /> Phase 1 Setup Active
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl mx-auto w-full px-6 py-12">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-extrabold text-white mb-3">
            Welcome to CodeDuel Setup
          </h2>
          <p className="text-slate-400 max-w-xl mx-auto text-sm leading-relaxed">
            Your monorepo foundation is configured. Below is the live connection test between your Vite frontend and Express backend.
          </p>
        </div>

        {/* Cloud Architecture Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-slate-900/50 border border-slate-800 p-5 rounded-xl">
            <div className="w-10 h-10 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-3">
              <Globe className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-white mb-1 text-sm">React (Vite) + Tailwind</h3>
            <p className="text-xs text-slate-400">Client UI with Monaco Editor, Realtime subscriptions, and anti-cheat tracking.</p>
          </div>

          <div className="bg-slate-900/50 border border-slate-800 p-5 rounded-xl">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-3">
              <Server className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-white mb-1 text-sm">Express API (Node.js)</h3>
            <p className="text-xs text-slate-400">Secured judging orchestration, server timer authority, and rating calculations.</p>
          </div>

          <div className="bg-slate-900/50 border border-slate-800 p-5 rounded-xl">
            <div className="w-10 h-10 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center mb-3">
              <Database className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-white mb-1 text-sm">Supabase Cloud</h3>
            <p className="text-xs text-slate-400">PostgreSQL with Row Level Security, Auth (Google & Email), and Realtime websockets.</p>
          </div>
        </div>

        {/* Backend Connection Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-white text-base">Backend Health Check</h3>
              <p className="text-xs text-slate-400">Test if the client can communicate with Express at <code>{import.meta.env.VITE_API_URL || 'http://localhost:5000'}</code></p>
            </div>
            <button
              onClick={checkBackendHealth}
              disabled={loading}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors shadow-md shadow-indigo-600/30"
            >
              {loading ? 'Pinging...' : 'Test Connection'}
            </button>
          </div>

          {serverStatus && (
            <div className={`p-4 rounded-lg border text-xs font-mono mt-4 ${serverStatus.success ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300' : 'bg-red-950/40 border-red-800 text-red-300'}`}>
              {serverStatus.success ? (
                <div>
                  <p className="font-bold flex items-center gap-1.5 mb-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Server is reachable and healthy!
                  </p>
                  <pre className="mt-2 text-slate-300 bg-slate-950/80 p-2.5 rounded border border-slate-800">
                    {JSON.stringify(serverStatus.data, null, 2)}
                  </pre>
                </div>
              ) : (
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-red-400 mt-0.5" />
                  <div>
                    <p className="font-bold">Connection Failed</p>
                    <p className="text-slate-300 mt-1">{serverStatus.error}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-4 px-6 text-center text-xs text-slate-500">
        CodeDuel &copy; 2026 &bull; Cloud Computing College Project &bull; Free Cloud Architecture
      </footer>
    </div>
  );
}
