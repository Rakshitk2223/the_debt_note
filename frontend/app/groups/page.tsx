"use client";
import React, { useEffect, useState } from 'react';
import Header from '@/components/Header';
import { useAuth } from '@/context/AuthContext';
import { supabaseBrowser } from '@/utils/supabase/client';
import { Group } from '@/utils/types';
import { useRouter } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default function GroupsPage() {
  const { user } = useAuth();
  const [groups, setGroups] = useState<Group[]>([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const router = useRouter();

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const memberRes = await supabaseBrowser.from('group_members').select('group_id').eq('user_id', user.id);
    const ids = memberRes.data?.map(m => m.group_id) || [];
    if (ids.length) {
      const groupRes = await supabaseBrowser.from('groups').select('id, name, created_by, created_at').in('id', ids).order('created_at', { ascending: false });
      if (!groupRes.error && groupRes.data) setGroups(groupRes.data as any);
    } else {
      setGroups([]);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const createGroup = async () => {
    if (!user || !name.trim()) return;
    setCreating(true);
    const { data: gRes, error } = await supabaseBrowser.from('groups').insert({ name: name.trim(), created_by: user.id }).select('id').single();
    if (error || !gRes) {
      alert('Failed to create group: ' + error?.message);
      setCreating(false);
      return;
    }
    const { error: gmErr } = await supabaseBrowser.from('group_members').insert({ group_id: gRes.id, user_id: user.id });
    if (gmErr) {
      alert('Failed to add you to group: ' + gmErr.message);
    }
    setName('');
    setCreating(false);
    await load();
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
        <section className="space-y-4">
          <h1 className="text-xl font-semibold">Your Groups</h1>
          <div className="flex gap-2">
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Group name" className="border rounded px-3 py-2 text-sm flex-1" />
            <button disabled={creating || !name.trim()} onClick={createGroup} className="px-4 py-2 rounded bg-indigo-600 text-white text-sm disabled:opacity-50">
              {creating ? 'Creating…' : 'Create'}
            </button>
          </div>
          {loading ? <p className="text-sm text-gray-500">Loading…</p> : (
            groups.length ? (
              <ul className="space-y-2">
                {groups.map(g => (
                  <li key={g.id} className="p-3 rounded border bg-white flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{g.name}</p>
                      <p className="text-xs text-gray-500">{g.id}</p>
                    </div>
                    <button onClick={() => router.push(`/dashboard?group=${g.id}`)} className="text-xs px-2 py-1 rounded bg-indigo-600 text-white">Open</button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-gray-500">No groups yet. Create one above.</p>
          )}
        </section>
      </main>
    </div>
  );
}
