import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Swords, LogOut, User, Trophy, LayoutDashboard, Code, Users, Bell, Calendar, PlusCircle, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { supabase } from '../lib/supabaseClient';
import FriendsModal from './FriendsModal';

export default function Navbar() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Hide navbar completely for students inside the live exam arena (full-screen exam lock)
  const isStudentInArena = !isAdmin && location.pathname.startsWith('/arena/');

  const [friendsModalOpen, setFriendsModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState('friends');
  const [unreadCount, setUnreadCount] = useState(0);

  // Check unread notifications count (Students only)
  const checkNotifications = async () => {
    if (!user || isAdmin) return;
    try {
      const data = await apiRequest('/api/friends/notifications');
      const unread = (data.notifications || []).filter(n => n.status === 'unread').length;
      setUnreadCount(unread);
    } catch (err) {
      // Quiet fail if not yet seeded
    }
  };

  useEffect(() => {
    if (!user || isAdmin) {
      setUnreadCount(0);
      return;
    }

    checkNotifications();
    const interval = setInterval(checkNotifications, 5000);

    const channelId = `navbar-notifs:${user.id}:${Math.random().toString(36).slice(2, 8)}`;
    const notifChannel = supabase
      .channel(channelId)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
        () => {
          checkNotifications();
        }
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(notifChannel);
    };
  }, [user, isAdmin]);

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  if (isStudentInArena) {
    return null;
  }

  return (
    <>
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-40 px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="p-2 bg-indigo-600 rounded-lg shadow-md shadow-indigo-600/30 group-hover:bg-indigo-500 transition-colors">
              <Swords className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white flex items-center gap-1.5">
                CodeDuel
                <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Live
                </span>
              </span>
            </div>
          </Link>

          {/* Navigation Actions */}
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <Link
                  to="/dashboard"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4 text-indigo-400" />
                  {isAdmin ? 'Admin Dashboard' : 'Dashboard'}
                </Link>

                <Link
                  to="/contests"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors"
                >
                  <Calendar className="w-4 h-4 text-amber-400" />
                  Contests
                </Link>

                {isAdmin && (
                  <Link
                    to="/create-contest"
                    className="flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-lg transition-colors"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    Host Contest
                  </Link>
                )}

                {!isAdmin && (
                  <Link
                    to="/practice"
                    className="flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors"
                  >
                    <Code className="w-4 h-4 text-emerald-400" />
                    Practice
                  </Link>
                )}

                {/* Friends Button */}
                {!isAdmin && (
                  <button
                    onClick={() => {
                      setModalTab('friends');
                      setFriendsModalOpen(true);
                    }}
                    title="Friends & Online Presence"
                    className="flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors px-2 py-1 rounded-lg hover:bg-slate-800"
                  >
                    <Users className="w-4 h-4 text-sky-400" />
                    Friends
                  </button>
                )}

                {/* Notification Bell (Students Only) */}
                {!isAdmin && (
                  <button
                    onClick={() => {
                      setModalTab('notifications');
                      setFriendsModalOpen(true);
                    }}
                    title="Notifications"
                    className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors relative"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                    )}
                  </button>
                )}

                {/* User Status / Rating Badge */}
                <div className="flex items-center gap-2 bg-slate-800/80 border border-slate-700/60 px-3 py-1.5 rounded-lg text-xs font-mono">
                  {isAdmin ? (
                    <>
                      <Shield className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-slate-200 font-semibold">
                        {profile?.username || user.email?.split('@')[0]}
                      </span>
                      <span className="text-amber-400 font-bold bg-amber-950/60 px-1.5 py-0.5 rounded border border-amber-800/50">
                        ADMIN
                      </span>
                    </>
                  ) : (
                    <>
                      <Trophy className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-slate-300 font-semibold">
                        {profile?.username || user.email?.split('@')[0]}
                      </span>
                      <span className="text-indigo-400 font-bold bg-indigo-950/60 px-1.5 py-0.5 rounded border border-indigo-800/50">
                        {profile?.rating ?? 1000}
                      </span>
                    </>
                  )}
                </div>

                {/* Sign Out Button */}
                <button
                  onClick={handleSignOut}
                  title="Sign out"
                  className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-950/30 rounded-lg transition-colors border border-transparent hover:border-red-900/40"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  to="/auth?mode=signin"
                  className="text-xs font-semibold text-slate-300 hover:text-white transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/auth?mode=signup"
                  className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-md shadow-indigo-600/30 transition-colors"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Friends & Notifications Modal */}
      <FriendsModal
        isOpen={friendsModalOpen}
        onClose={() => {
          setFriendsModalOpen(false);
          checkNotifications();
        }}
        initialTab={modalTab}
        onNotificationsUpdated={checkNotifications}
      />
    </>
  );
}
