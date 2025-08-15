"use client";
import React, { useEffect, useState, useMemo, Suspense } from 'react';
import Header from '@/components/Header';
import BalanceSummary from '@/components/BalanceSummary';
import { supabaseBrowser } from '@/utils/supabase/client';
import AddExpenseModal from '@/components/AddExpenseModal';
import ExpenseList from '@/components/ExpenseList';
import FilteredSplitList from '@/components/FilteredSplitList';
import { Expense, Profile, Group, GroupMember } from '@/utils/types';
import { useAuth } from '@/context/AuthContext';
import { useSearchParams, useRouter } from 'next/navigation';
import { PAYMENT_STATUS_META } from '@/utils/paymentStatus';

export const dynamic = 'force-dynamic';

// Inner component isolates useSearchParams so outer can wrap in Suspense.
function DashboardInner() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string,string>>({});
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([]);
  const searchParams = useSearchParams();
  const router = useRouter();
  const selectedGroupId = searchParams.get('group') || '';
  const { user, loading: authLoading } = useAuth();
  const [filterMode, setFilterMode] = useState<'all' | 'you_owe' | 'owed_to_you' | 'pending'>('all');
  const [pending, setPending] = useState<any[]>([]);
  const [myPending, setMyPending] = useState<any[]>([]); // debtor-side pending (created_by = me, status pending)

  const loadAll = async () => {
    if (!user) return;
    const groupFilter = selectedGroupId ? { group_id: selectedGroupId } : {};
    const [groupRes] = await Promise.all([
      supabaseBrowser.from('groups').select('id, name, created_by, created_at').in('id',
        (await supabaseBrowser.from('group_members').select('group_id').eq('user_id', user.id)).data?.map(g => g.group_id) || []
      )
    ]);
    if (!groupRes.error && groupRes.data) setGroups(groupRes.data as any);
    // If no selectedGroupId but groups exist, set first
    if (!selectedGroupId && groupRes.data && groupRes.data.length > 0) {
      const first = groupRes.data[0].id;
      router.replace(`/dashboard?group=${first}`);
      return; // subsequent load after URL change
    }
    if (selectedGroupId) {
      const gmRes = await supabaseBrowser.from('group_members').select('group_id, user_id').eq('group_id', selectedGroupId);
      if (!gmRes.error && gmRes.data) {
        setGroupMembers(gmRes.data as any);
        const memberIds = gmRes.data.map(m => m.user_id);
        if (memberIds.length) {
          const profRes = await supabaseBrowser.from('profiles').select('id, full_name, avatar_url, created_at, updated_at').in('id', memberIds);
            if (!profRes.error && profRes.data) {
              setProfiles(profRes.data as any);
              const map: Record<string,string> = {};
              profRes.data.forEach((p: any) => { map[p.id] = p.full_name || p.id.slice(0,8); });
              setProfilesMap(map);
            }
        }
      }
  // Expense fetching (with payments) handled by ExpenseList via onData
    } else {
      setExpenses([]);
      setGroupMembers([]);
      setProfiles([]);
      setProfilesMap({});
    }
  };

  useEffect(() => { loadAll(); }, [refreshKey, selectedGroupId, user]);

  // Load pending payments where I am creditor (incoming approvals) and where I am debtor (my submitted)
  useEffect(() => {
    const loadPending = async () => {
      if (!user || !selectedGroupId) { setPending([]); return; }
      const { data, error } = await supabaseBrowser.rpc('pending_payments_by_group', { p_group_id: selectedGroupId, p_user_id: user.id });
      if (!error && data) setPending(data as any[]); else setPending([]);
    };
    const loadMyPending = async () => {
      if (!user || !selectedGroupId) { setMyPending([]); return; }
      // Query payments joined through split->expense to get description & creditor
      const { data, error } = await supabaseBrowser.from('payments')
        .select('id, amount, status, created_at, expense_splits ( expense_id, expenses ( description, paid_by, group_id ) )')
        .in('status',['pending','awaiting_recipient_confirmation'])
        .eq('created_by', user.id)
        .eq('expense_splits.expenses.group_id', selectedGroupId);
      if (!error && data) {
        const rows = data.map((p:any) => ({
          payment_id: p.id,
          amount: p.amount,
          created_at: p.created_at,
          expense_description: p.expense_splits?.expenses?.description,
          creditor_id: p.expense_splits?.expenses?.paid_by
        }));
        setMyPending(rows);
      }
    };
    loadPending();
    loadMyPending();
    const channel = supabaseBrowser.channel('pending-payments')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'payments' }, (payload) => {
        const row: any = payload.new;
        if (row.status === 'pending' || row.status === 'awaiting_recipient_confirmation') {
          loadPending();
          loadMyPending();
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'payments' }, (payload) => {
        const row: any = payload.new;
  if (row.status === 'completed') {
          // A confirmation affects balances -> trigger refresh key to cascade expense reload via child components.
          setRefreshKey(k=>k+1);
          loadPending();
          loadMyPending();
        }
        if (row.status === 'pending' || row.status === 'awaiting_recipient_confirmation') {
          loadPending();
          loadMyPending();
        }
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'payments' }, () => {
        loadPending();
        loadMyPending();
      })
      .subscribe();
    return () => { supabaseBrowser.removeChannel(channel); };
  }, [user, selectedGroupId]);

  const memberIds = useMemo(() => groupMembers.map(m => m.user_id), [groupMembers]);

  const currentGroup = groups.find(g => g.id === selectedGroupId);

  if (authLoading) {
    return (
      <div className="flex flex-col min-h-screen">
        <Header />
        <div className="flex-1 flex items-center justify-center">
          <div className="space-y-4 text-center">
            <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto" />
            <p className="text-sm text-gray-500">Checking session…</p>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col min-h-screen">
        <Header />
        <div className="flex-1 flex items-center justify-center">Not authenticated.</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
  <main className="flex-1 p-6 space-y-8 max-w-5xl w-full mx-auto">
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 justify-between">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-semibold text-slate-100">Dashboard</h1>
              {currentGroup && <span className="text-sm px-2 py-1 rounded border border-blue-500 text-blue-400 bg-blue-500/10">Group: {currentGroup.name}</span>}
            </div>
            <div className="flex items-center gap-2">
              <a href={selectedGroupId ? `/dashboard/groups?group=${selectedGroupId}` : '/dashboard/groups'} className="text-sm text-blue-400 hover:text-blue-300 hover:underline">Manage Groups</a>
              {selectedGroupId && <AddExpenseModal groupId={selectedGroupId} memberIds={memberIds} profilesMap={profilesMap} onAdded={() => setRefreshKey(k => k + 1)} />}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {groups.map(g => (
              <button key={g.id} onClick={() => router.push(`/dashboard?group=${g.id}`)} className={`px-3 py-1 rounded border text-sm transition ${g.id === selectedGroupId ? 'bg-blue-500 text-white border-blue-500 shadow-sm' : 'surface hover:border-slate-500'}`}>{g.name}</button>
            ))}
            {groups.length === 0 && <p className="text-sm text-slate-500">No groups yet. <a className="text-blue-400 hover:text-blue-300 hover:underline" href="/groups">Create one</a>.</p>}
          </div>
        </section>
        {selectedGroupId && (
          <>
            <section className="flex flex-col gap-6 items-stretch sm:items-start">
              <BalanceSummary expenses={expenses} />
            </section>
            <section className="space-y-4">
              <h2 className="text-lg font-semibold text-slate-100">Recent Expenses</h2>
              <div className="flex gap-2 mb-2">
                {(
                  [
                    { key: 'all', label: 'All' },
                    { key: 'you_owe', label: 'You Owe' },
                    { key: 'owed_to_you', label: 'Owed To You' },
                    { key: 'pending', label: 'Pending' }
                  ] as const
                ).map(btn => (
                  <button
                    key={btn.key}
                    onClick={() => setFilterMode(btn.key)}
                    className={`px-3 py-1.5 rounded text-xs font-medium border transition ${filterMode===btn.key ? 'bg-blue-500 text-white border-blue-500 shadow-sm' : 'surface hover:border-slate-500'}`}
                  >{btn.label}</button>
                ))}
              </div>
              {filterMode === 'all' && (
                <ExpenseList refreshSignal={refreshKey} groupId={selectedGroupId} profilesMap={profilesMap} onData={setExpenses} />
              )}
              {filterMode === 'you_owe' && (
                <FilteredSplitList expenses={expenses} mode="you_owe" profilesMap={profilesMap} />
              )}
              {filterMode === 'owed_to_you' && (
                <FilteredSplitList expenses={expenses} mode="owed_to_you" profilesMap={profilesMap} />
              )}
              {filterMode === 'pending' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-200 mb-2">Incoming Approvals</h3>
                    {pending.length === 0 ? <p className="text-sm text-slate-500">No pending approvals.</p> : (
                      <ul className="space-y-2">
                        {pending.map(p => (
                          <PendingApprovalItem key={p.payment_id} item={p} onChange={()=>setRefreshKey(k=>k+1)} />
                        ))}
                      </ul>
                    )}
                  </div>
                  <div>
          <h3 className="text-sm font-semibold text-slate-200 mb-2">Your Submitted Payments</h3>
          {myPending.length === 0 ? <p className="text-sm text-slate-500">No pending submissions.</p> : (
                      <ul className="space-y-2">
                        {myPending.map(p => (
              <li key={p.payment_id} className="p-3 surface rounded flex items-center justify-between gap-3 text-sm">
                            <div className="min-w-0">
                <p className="text-slate-200">Waiting for <strong className="text-slate-100">{profilesMap[p.creditor_id] || p.creditor_id?.slice(0,8)}</strong> to confirm your {new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(p.amount)} payment for <em className="text-slate-100">{p.expense_description}</em>.</p>
                <p className="text-[11px] text-slate-500">Submitted {new Date(p.created_at).toLocaleString()}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

// Lightweight child component for incoming approvals with optimistic actions
const PendingApprovalItem: React.FC<{ item: any; onChange: () => void; }> = ({ item, onChange }) => {
  const [busy, setBusy] = useState<'confirm' | 'decline' | null>(null);
  const currency = new Intl.NumberFormat('en-IN',{ style:'currency', currency:'INR' });
  const meta = item.status && PAYMENT_STATUS_META[item.status as keyof typeof PAYMENT_STATUS_META];
  const doConfirm = async () => {
    if (busy) return; setBusy('confirm');
    await supabaseBrowser.from('payments').update({ status: 'completed' }).eq('id', item.payment_id);
    setBusy(null); onChange();
  };
  const doDecline = async () => {
    if (busy) return; setBusy('decline');
    await supabaseBrowser.from('payments').delete().eq('id', item.payment_id);
    setBusy(null); onChange();
  };
  return (
    <li className="p-3 surface rounded flex items-center justify-between gap-3 text-sm">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 text-slate-200">
          <span><strong className="text-slate-100">{item.debtor_name || item.debtor_id?.slice(0,8)}</strong> paid {currency.format(item.amount)} for <em className="text-slate-100">{item.expense_description}</em>.</span>
          {meta && (
            <span className={`px-1.5 py-0.5 rounded border text-[10px] ${meta.bg.replace('50','500/20')} ${meta.color.replace('700','300')} ${meta.border.replace('200','500/40')}`}>{meta.short}</span>
          )}
        </p>
        <p className="text-[11px] text-slate-500">Submitted {new Date(item.created_at).toLocaleString()}</p>
      </div>
      <div className="flex gap-2 shrink-0">
        <button disabled={busy!==null} onClick={doConfirm} className="px-2 py-1 text-[11px] rounded btn-primary disabled:opacity-50 min-w-[62px]">{busy==='confirm'?'Saving…':'Confirm'}</button>
        <button disabled={busy!==null} onClick={doDecline} className="px-2 py-1 text-[11px] rounded btn-danger disabled:opacity-50 min-w-[62px]">{busy==='decline'?'Removing…':'Decline'}</button>
      </div>
    </li>
  );
};

export default function DashboardPage(){
  return (
    <Suspense fallback={<div className="flex flex-col min-h-screen"><Header /><div className="flex-1 flex items-center justify-center">Loading...</div></div>}>
      <DashboardInner />
    </Suspense>
  );
}
