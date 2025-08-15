"use client";
import React from 'react';
import { supabaseBrowser } from '@/utils/supabase/client';
import { useAuth } from '@/context/AuthContext';

export const LoginButton: React.FC = () => {
  const { user, loading } = useAuth();

  const signIn = async () => {
    await supabaseBrowser.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`
      }
    });
  };
  const signOut = async () => {
    await supabaseBrowser.auth.signOut();
  };

  if (loading) return <button disabled className="px-4 py-2 rounded bg-slate-700 text-slate-400 animate-pulse">Loading…</button>;
  if (user) return <button onClick={signOut} className="px-4 py-2 rounded btn-secondary bg-slate-700/60 hover:bg-slate-600 text-slate-200 border border-slate-600">Sign out</button>;
  return <button onClick={signIn} className="px-4 py-2 rounded btn-primary">Sign in with Google</button>;
};

export default LoginButton;
