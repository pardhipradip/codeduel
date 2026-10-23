import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loader2 } from 'lucide-react';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400 gap-3">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        <p className="text-xs font-mono">Authenticating session...</p>
      </div>
    );
  }

  if (!user) {
    // Redirect unauthenticated visitors to login, preserving intended destination
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  return children;
}
