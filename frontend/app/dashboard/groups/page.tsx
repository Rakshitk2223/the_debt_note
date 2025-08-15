"use client";
import React, { useEffect, useState, Suspense } from 'react';
import Header from '@/components/Header';
import { useAuth } from '@/context/AuthContext';
import { supabaseBrowser } from '@/utils/supabase/client';
import { useSearchParams, useRouter } from 'next/navigation';
import { Group, Profile } from '@/utils/types';

export const dynamic = 'force-dynamic';

interface Member extends Profile {}

function ManageGroupInner() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const groupId = searchParams.get('group') || '';
  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState('');
  const [inviteGenerating, setInviteGenerating] = useState(false);
  const [latestInvite, setLatestInvite] = useState<string | null>(null);

  const load = async () => {
    if (!user || !groupId) return;
    setLoading(true);
    setError(null);
    // Verify user is member
    const membership = await supabaseBrowser.from('group_members').select('group_id').eq('group_id', groupId).eq('user_id', user.id).maybeSingle();
    if (membership.error || !membership.data) {
      setError('You do not have access to this group.');
      setLoading(false);
      return;
    }
    const [gRes, mRes] = await Promise.all([
      supabaseBrowser.from('groups').select('id, name, created_by, created_at').eq('id', groupId).single(),
  supabaseBrowser.from('group_members').select('user_id, group_id, profiles ( id, full_name, avatar_url, created_at, updated_at )').eq('group_id', groupId)
    ]);
    if (!gRes.error && gRes.data) setGroup(gRes.data as any);
    if (!mRes.error && mRes.data) {
      const profs = mRes.data.map((row: any) => ({
  id: row.profiles.id,
  full_name: row.profiles.full_name,
  avatar_url: row.profiles.avatar_url,
  created_at: row.profiles.created_at,
  updated_at: row.profiles.updated_at
      }));
      setMembers(profs);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [user, groupId]);

  const invite = async () => {
    if (!email.trim() || !groupId) return;
    setInviting(true);
    setError(null);
    try {
      const normalized = email.trim().toLowerCase();
      // Expected: RPC returns { id: uuid, email: text, username?: text }
      const { data: found, error: lookupError } = await supabaseBrowser.rpc('find_user_id_by_email', { p_email: normalized });
      if (lookupError || !found) {
        setError('User does not exist and must sign up first.');
        return;
      }
      // Support RPC returning either raw uuid or object
      const targetUserId = typeof found === 'string' ? found : (found.id || found.user_id);
      if (!targetUserId) {
        setError('User does not exist and must sign up first.');
        return;
      }
      const { error: gmErr } = await supabaseBrowser.from('group_members').insert({ group_id: groupId, user_id: targetUserId });
      if (gmErr && !/duplicate key/i.test(gmErr.message)) {
        setError('Failed to add member: ' + gmErr.message);
        return;
      }
      setEmail('');
      await load();
    } finally {
      setInviting(false);
    }
  };

  if (!user) return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <div className="flex-1 flex items-center justify-center">Loading session…</div>
    </div>
  );

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-1 p-6 space-y-8 max-w-3xl w-full mx-auto">
        <button onClick={() => router.back()} className="text-xs text-blue-400 hover:text-blue-300 hover:underline">← Back</button>
        {loading ? <p className="text-sm text-slate-500">Loading group…</p> : error ? (
          <div className="p-4 rounded border border-rose-500/40 bg-rose-500/10 text-rose-300 text-sm">{error}</div>
        ) : group ? (
          <>
            <section className="space-y-2">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-xl font-semibold text-slate-100">{group.name}</h1>
                {group.created_by === user.id && !renaming && (
                  <button onClick={()=>{setRenaming(true); setNewName(group.name);}} className="text-xs px-2 py-1 rounded border surface hover:border-slate-500">Rename</button>
                )}
                {group.created_by === user.id && renaming && (
                  <form onSubmit={async e=>{e.preventDefault(); if(!newName.trim()) return; await supabaseBrowser.from('groups').update({ name: newName.trim() }).eq('id', group.id); setRenaming(false); load();}} className="flex items-center gap-2 text-xs">
                    <input value={newName} onChange={e=>setNewName(e.target.value)} className="px-2 py-1 text-xs" />
                    <button type="submit" className="px-2 py-1 rounded btn-primary">Save</button>
                    <button type="button" onClick={()=>setRenaming(false)} className="px-2 py-1 rounded btn-secondary">Cancel</button>
                  </form>
                )}
                {group.created_by === user.id && (
                  <button
                    onClick={async()=>{
                      if(!confirm('This will permanently delete the group and all related data. Continue?')) return;
                      const { error: delErr } = await supabaseBrowser.rpc('delete_group_and_data', { p_group_id: group.id });
                      if (delErr) { alert('Failed to delete group: '+delErr.message); return; }
                      router.replace('/dashboard');
                    }}
                    className="text-xs px-2 py-1 rounded btn-danger"
                  >Delete Group</button>
                )}
                {group.created_by === user.id && (
                  <button
                    disabled={inviteGenerating}
                    onClick={async()=>{
                      setInviteGenerating(true);
                      setLatestInvite(null);
                      const { data, error: invErr } = await supabaseBrowser.from('group_invites').insert({ group_id: group.id }).select('id').single();
                      setInviteGenerating(false);
                      if (invErr || !data) { alert('Failed to generate invite: '+invErr?.message); return; }
                      setLatestInvite(`${window.location.origin}/join/${data.id}`);
                    }}
                    className="text-xs px-2 py-1 rounded border surface hover:border-slate-500 disabled:opacity-50"
                  >{inviteGenerating ? 'Generating…' : 'Generate Invite Link'}</button>
                )}
              </div>
              <p className="text-xs text-slate-500">Group ID: {group.id}</p>
              {latestInvite && (
                <div className="mt-2 p-2 border border-blue-500/40 rounded bg-blue-500/10 flex items-center gap-2 text-xs">
                  <input readOnly value={latestInvite} className="flex-1 bg-transparent text-blue-300 truncate" />
                  <button onClick={()=>{navigator.clipboard.writeText(latestInvite);}} className="px-2 py-1 rounded btn-primary">Copy</button>
                </div>
              )}
            </section>
            <section className="space-y-3">
              <h2 className="text-sm font-medium uppercase tracking-wide text-slate-400">Invite Member</h2>
              <div className="flex gap-2">
                <input value={email} onChange={e => setEmail(e.target.value)} placeholder="User email" className="flex-1 px-3 py-2 text-sm" />
                <button disabled={inviting || !email.trim()} onClick={invite} className="px-4 py-2 rounded btn-primary text-sm disabled:opacity-50">{inviting ? 'Adding…' : 'Add'}</button>
              </div>
              <p className="text-xs text-slate-500">User must already exist. This simply links them to the group.</p>
              {error && <p className="text-xs text-rose-400">{error}</p>}
            </section>
            <section className="space-y-3">
              <h2 className="text-sm font-medium uppercase tracking-wide text-slate-400">Members</h2>
              {members.length === 0 ? <p className="text-sm text-slate-500">No members yet.</p> : (
                <ul className="divide-y divide-slate-700 border border-slate-700 rounded surface">
                  {members.map(m => (
                    <li key={m.id} className="flex items-center justify-between p-3">
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-slate-200">{m.full_name || m.id}</span>
                        <span className="text-xs text-slate-500">{m.id}</span>
                      </div>
                      {group.created_by === user.id && m.id !== user.id && (
                        <button onClick={async()=>{ await supabaseBrowser.from('group_members').delete().eq('group_id', group.id).eq('user_id', m.id); load(); }} className="text-xs px-2 py-1 rounded btn-danger">Remove</button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : <p className="text-sm text-slate-500">Group not found.</p>}
      </main>
    </div>
  );
}

export default function ManageGroupPage(){
  return (
    <Suspense fallback={<div className="flex flex-col min-h-screen"><Header /><div className="flex-1 flex items-center justify-center">Loading...</div></div>}>
      <ManageGroupInner />
    </Suspense>
  );
}
