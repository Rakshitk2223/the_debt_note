"use client";
import React, { useEffect, useState, Suspense } from 'react';
import Header from '@/components/Header';
import { supabaseBrowser } from '@/utils/supabase/client';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Expense, ExpenseSplit, Profile } from '@/utils/types';

export const dynamic = 'force-dynamic';

interface ActivityItem { id: string; created_at: string; text: string; amount: number; type: 'expense' | 'settlement'; }

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

function HistoryInner() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const selectedGroupId = searchParams.get('group') || '';
  const [loading, setLoading] = useState(true);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string,string>>({});

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      if (!selectedGroupId) { setActivities([]); setLoading(false); return; }
      const gmRes = await supabaseBrowser.from('group_members').select('user_id').eq('group_id', selectedGroupId);
      const memberIds = gmRes.data?.map(m => m.user_id) || [];
      let localMap: Record<string,string> = {};
      if (memberIds.length) {
        const profRes = await supabaseBrowser.from('profiles').select('id, full_name, nickname').in('id', memberIds);
        if (!profRes.error && profRes.data) {
          profRes.data.forEach((p:any) => { localMap[p.id] = p.nickname || p.full_name || p.id.slice(0,8); });
        }
      }
      const { data, error } = await supabaseBrowser
        .from('expenses')
        .select('id, description, amount, paid_by, created_at, group_id, expense_splits(id, user_id, amount)')
        .eq('group_id', selectedGroupId)
        .order('created_at', { ascending: false });
      if (!error && data) {
        const items: ActivityItem[] = [];
        for (const e of data as any[]) {
          const isSettlement = e.description?.toLowerCase().startsWith('settlement');
          const splits: ExpenseSplit[] = (e.expense_splits || []).map((s:any) => ({ id: s.id, expense_id: e.id, user_id: s.user_id, amount: s.amount }));
          if (isSettlement) {
            const receiver = splits.find(s => s.user_id !== e.paid_by);
            if (receiver) {
              const payerName = e.paid_by === user.id ? 'You' : (localMap[e.paid_by] || e.paid_by.slice(0,8));
              const receiverName = receiver.user_id === user.id ? 'you' : (localMap[receiver.user_id] || receiver.user_id.slice(0,8));
              const text = `${payerName} paid ${receiverName} ${currency.format(receiver.amount)} as a settlement.`;
              items.push({ id: e.id, created_at: e.created_at, text, amount: receiver.amount, type: 'settlement' });
            }
          } else {
            const payerName = e.paid_by === user.id ? 'You' : (localMap[e.paid_by] || e.paid_by.slice(0,8));
            const others = splits.filter(s => s.user_id !== e.paid_by);
            const involvedNames = others.map(s => s.user_id === user.id ? 'you' : (localMap[s.user_id] || s.user_id.slice(0,8)));
            const shareText = involvedNames.length ? ` split with ${involvedNames.join(', ')}` : '';
            const text = `${payerName} paid ${currency.format(e.amount)} for ${e.description}${shareText}.`;
            items.push({ id: e.id, created_at: e.created_at, text, amount: e.amount, type: 'expense' });
          }
        }
        if (!cancelled) {
          setProfilesMap(localMap);
          setActivities(items.sort((a,b)=> new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
        }
      }
      if (!cancelled) setLoading(false);
    };
    load();
    return () => { cancelled = true; };
  }, [user, selectedGroupId]);

  if (!user) return <div className="flex flex-col min-h-screen"><Header /><div className="flex-1 flex items-center justify-center">Loading...</div></div>;

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-1 max-w-3xl mx-auto w-full p-6 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">History</h2>
          {!selectedGroupId && <p className="text-xs text-gray-500">Select a group first.</p>}
        </div>
        {loading && <div className="space-y-2">{Array.from({ length: 6 }).map((_,i)=><div key={i} className="h-10 bg-gray-200 rounded animate-pulse" />)}</div>}
        {!loading && activities.length === 0 && <p className="text-sm text-gray-500">No activity yet.</p>}
        <ul className="space-y-3">
          {activities.map(a => (
            <li key={a.id} className="border rounded p-3 bg-white">
              <p className="text-sm">{a.text}</p>
              <p className="text-[10px] text-gray-400 mt-1">{new Date(a.created_at).toLocaleString()}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

export default function HistoryPage(){
  return (
    <Suspense fallback={<div className="flex flex-col min-h-screen"><Header /><div className="flex-1 flex items-center justify-center">Loading...</div></div>}>
      <HistoryInner />
    </Suspense>
  );
}
