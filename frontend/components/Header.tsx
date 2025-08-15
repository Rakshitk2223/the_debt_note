"use client";
import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import LoginButton from './LoginButton';
import { supabaseBrowser } from '@/utils/supabase/client';

export const Header: React.FC = () => {
  const { user } = useAuth();
  const [nickname, setNickname] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!user) { setNotifications([]); return; }
    const fetchUnread = async () => {
      // Try unified OR; if API returns 400 fallback to two-step merge
      let notes: any[] | null = null;
      const attempt = await supabaseBrowser
        .from('notifications')
        .select('id, message, created_at, read')
        .eq('user_id', user.id)
        .or('read.is.null,read.eq.false')
        .order('created_at', { ascending: false });
      if (!attempt.error) {
        notes = attempt.data || [];
      } else {
        const [nullRes, falseRes] = await Promise.all([
          supabaseBrowser.from('notifications').select('id, message, created_at, read').eq('user_id', user.id).is('read', null),
          supabaseBrowser.from('notifications').select('id, message, created_at, read').eq('user_id', user.id).eq('read', false)
        ]);
        if (!nullRes.error || !falseRes.error) {
          const map: Record<string, any> = {};
          (nullRes.data||[]).forEach(n=>{ map[n.id]=n; });
          (falseRes.data||[]).forEach(n=>{ map[n.id]=n; });
          notes = Object.values(map).sort((a:any,b:any)=> new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        }
      }
      if (notes) setNotifications(notes);
    };
    (async () => {
      const { data: profile } = await supabaseBrowser.from('profiles').select('nickname, avatar_url').eq('id', user.id).single();
      if (profile) { setNickname(profile.nickname); setAvatarUrl(profile.avatar_url); }
      await fetchUnread();
    })();
    const channel = supabaseBrowser.channel('notifications-feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, async (payload) => {
        // Re-fetch to ensure accuracy (e.g., if multiple inserts or external reads happen)
        await fetchUnread();
      })
      .subscribe();
    return () => { supabaseBrowser.removeChannel(channel); };
  }, [user]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (open && dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('click', onClick);
    return () => window.removeEventListener('click', onClick);
  }, [open]);

  const markAllRead = async () => {
    if (!user || notifications.length === 0) return;
    const ids = notifications.map(n => n.id);
    await supabaseBrowser.from('notifications').update({ read: true }).in('id', ids);
    setNotifications([]);
  };
  return (
    <header className="w-full flex items-center justify-between py-4 px-6 border-b border-slate-700 bg-slate-800">
      <div className="flex items-center gap-6">
        <a href="/dashboard" className="text-xl font-semibold text-slate-100 tracking-tight">The Debt Note</a>
      </div>
      <div className="flex items-center gap-4 relative">
        {user && (
          <div className="relative" ref={dropdownRef}>
            <button onClick={() => setOpen(o=>!o)} className="relative p-2 rounded hover:bg-slate-700 focus:outline-none text-blue-400">
              <span className="text-lg leading-none">🔔</span>
              {notifications.length > 0 && <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full shadow" />}
            </button>
            {open && (
              <div className="absolute right-0 mt-2 w-72 max-h-80 overflow-auto bg-slate-800 border border-slate-700 rounded shadow-xl z-50 p-3 space-y-3">
                <div className="flex items-center justify-between text-slate-200">
                  <h4 className="text-sm font-medium">Notifications</h4>
                  {notifications.length > 0 && <button onClick={markAllRead} className="text-[11px] text-blue-400 hover:text-blue-300 hover:underline">Mark all read</button>}
                </div>
                {notifications.length === 0 && <p className="text-xs text-slate-500">No unread notifications.</p>}
                {notifications.map(n => (
                  <div key={n.id} className="text-xs p-2 rounded border border-slate-600 bg-slate-700/60 flex flex-col gap-1">
                    <p className="whitespace-pre-wrap break-words leading-snug text-slate-200">{n.message || 'Notification'}</p>
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] text-slate-500">{new Date(n.created_at).toLocaleString()}</p>
                      <button
                        onClick={async()=>{ await supabaseBrowser.from('notifications').update({ read: true }).eq('id', n.id); setNotifications(prev=>prev.filter(p=>p.id!==n.id)); }}
                        className="text-[10px] text-blue-400 hover:text-blue-300 hover:underline"
                      >Mark read</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {user && (
          <div className="flex items-center gap-2 pr-2">
            <div className="w-8 h-8 rounded-full bg-slate-600 flex items-center justify-center text-[11px] text-slate-100 overflow-hidden ring-1 ring-slate-500">
              {avatarUrl ? <img src={avatarUrl} alt="avatar" className="w-full h-full object-cover" /> : (nickname?.[0] || user.email?.[0] || '?').toUpperCase()}
            </div>
            <span className="text-sm text-slate-300 max-w-[160px] truncate">{nickname || user.email}</span>
          </div>
        )}
        <LoginButton />
      </div>
    </header>
  );
};

export default Header;
