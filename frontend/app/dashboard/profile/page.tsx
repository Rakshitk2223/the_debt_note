"use client";
import React, { useEffect, useState } from 'react';
import Header from '@/components/Header';
import { useAuth } from '@/context/AuthContext';
import { supabaseBrowser } from '@/utils/supabase/client';

export const dynamic = 'force-dynamic';

export default function ProfilePage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState<string | null>('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [nickname, setNickname] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      setLoading(true);
      const { data, error } = await supabaseBrowser.from('profiles').select('full_name, avatar_url, nickname').eq('id', user.id).single();
      if (!error && data) {
        setFullName(data.full_name);
        setAvatarUrl(data.avatar_url);
        setNickname(data.nickname || '');
      }
      setLoading(false);
    };
    load();
  }, [user]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setMessage(null);
    const { error } = await supabaseBrowser.from('profiles').update({ nickname: nickname || null }).eq('id', user.id);
    if (error) setMessage('Failed to update: ' + error.message); else setMessage('Nickname updated');
    setSaving(false);
  };

  if (!user) return <div className="flex flex-col min-h-screen"><Header /><div className="flex-1 flex items-center justify-center">Loading...</div></div>;

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-1 max-w-xl mx-auto w-full p-6 space-y-6">
        <h2 className="text-xl font-semibold">Profile</h2>
        {loading ? <div className="space-y-2">{Array.from({length:3}).map((_,i)=><div key={i} className="h-6 bg-gray-200 animate-pulse rounded" />)}</div> : (
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 text-sm overflow-hidden">
                {avatarUrl ? <img src={avatarUrl} alt="avatar" className="w-full h-full object-cover" /> : (fullName?.[0] || user.email?.[0] || '?').toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-medium">{fullName || 'No name set'}</p>
                <p className="text-xs text-gray-500">{user.email}</p>
                {nickname && <p className="text-xs mt-1"><span className="px-2 py-0.5 bg-indigo-50 border border-indigo-200 rounded">Nickname: {nickname}</span></p>}
              </div>
            </div>
            <form onSubmit={save} className="space-y-3">
              <div>
                <label className="block text-xs font-medium uppercase tracking-wide text-gray-600">Nickname</label>
                <input value={nickname} onChange={e => setNickname(e.target.value)} className="mt-1 w-full border rounded px-3 py-2 text-sm" placeholder="Enter a nickname (optional)" />
              </div>
              <div className="flex gap-2">
                <button disabled={saving} className="px-4 py-2 rounded bg-indigo-600 text-white text-sm disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button>
              </div>
              {message && <p className="text-xs text-gray-600">{message}</p>}
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
