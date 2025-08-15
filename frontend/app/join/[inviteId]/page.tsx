"use client";
import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Header from '@/components/Header';
import { useAuth } from '@/context/AuthContext';
import { supabaseBrowser } from '@/utils/supabase/client';
import LoginButton from '@/components/LoginButton';

interface InviteRow { id: string; group_id: string; created_at: string; groups?: { id: string; name: string; created_by: string }; }

export default function JoinGroupPage() {
  const params = useParams();
  const inviteId = params?.inviteId as string;
  const { user, loading } = useAuth();
  const router = useRouter();
  const [invite, setInvite] = useState<InviteRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const loadInvite = async () => {
    if (!inviteId) return;
    const { data, error } = await supabaseBrowser.from('group_invites').select('id, group_id, created_at, groups ( id, name, created_by )').eq('id', inviteId).maybeSingle();
    if (error || !data) { setError('Invite not found or expired.'); return; }
    setInvite(data as any);
  };

  useEffect(() => { loadInvite(); }, [inviteId]);

  // Auto-join logic when user authenticated
  useEffect(() => {
    const autoJoin = async () => {
      if (loading) return;
      if (!user || !invite) return;
      setJoining(true);
      // Add member if not already
      const { error: gmErr } = await supabaseBrowser.from('group_members').insert({ group_id: invite.group_id, user_id: user.id });
      if (gmErr && !/duplicate key/i.test(gmErr.message)) { setError('Failed to join group: '+gmErr.message); setJoining(false); return; }
      // Delete invite (single-use)
      await supabaseBrowser.from('group_invites').delete().eq('id', invite.id);
      setJoining(false);
      router.replace(`/dashboard?group=${invite.group_id}`);
    };
    autoJoin();
  }, [user, loading, invite, router]);

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-1 p-6 flex items-center justify-center">
        <div className="w-full max-w-md space-y-6 bg-white p-6 rounded border">
          {!invite && !error && <p className="text-sm text-gray-500">Loading invite…</p>}
          {error && <p className="text-sm text-rose-600">{error}</p>}
          {invite && (
            <>
              <h1 className="text-xl font-semibold text-center">Group Invitation</h1>
              <p className="text-sm text-gray-600 text-center">You've been invited to join <span className="font-medium">{invite.groups?.name || 'a group'}</span>.</p>
              {!user && (
                <div className="space-y-3">
                  <p className="text-sm text-gray-600 text-center">Please sign in to accept this invite.</p>
                  <div className="flex justify-center"><LoginButton /></div>
                </div>
              )}
              {user && joining && <p className="text-sm text-gray-500 text-center">Joining group…</p>}
              {user && !joining && <p className="text-sm text-green-600 text-center">Processing… redirecting.</p>}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
