"use client";
import React, { useMemo, useState } from 'react';
import { Expense } from '@/utils/types';
import { useAuth } from '@/context/AuthContext';
import { supabaseBrowser } from '@/utils/supabase/client';

interface Props {
  expenses: Expense[];
  mode: 'you_owe' | 'owed_to_you';
  profilesMap?: Record<string,string>;
}

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

const FilteredSplitList: React.FC<Props> = ({ expenses, mode, profilesMap }) => {
  const { user } = useAuth();
  const items = useMemo(() => {
    if (!user) return [];
  const rows: { key: string; amount: number; remaining: number; description: string; context: string; created_at: string; debtor_id?: string; payer_id?: string }[] = [];
    for (const e of expenses) {
      const isSettlement = e.description?.toLowerCase().startsWith('settlement');
      if (isSettlement) continue; // exclude settlement entries
      const splits = e.splits || [];
      if (mode === 'you_owe') {
        if (e.paid_by === user.id) continue;
        const mine = splits.find(s => s.user_id === user.id);
        if (mine && mine.amount > 0.009) {
          const paid = (mine.payments||[]).reduce((a,p)=>a+p.amount,0);
          const remain = Math.max(0, mine.amount - paid);
          if (remain <= 0.009) continue; // fully settled
          const payerName = profilesMap?.[e.paid_by] || e.paid_by.slice(0,8);
          rows.push({ key: e.id + ':' + (mine.id || 'm'), amount: mine.amount, remaining: remain, description: e.description, context: `You owe ${currency.format(remain)} to ${payerName}`, created_at: e.created_at, payer_id: e.paid_by });
        }
      } else if (mode === 'owed_to_you') {
        if (e.paid_by !== user.id) continue;
        for (const s of splits) {
          if (s.user_id === user.id) continue;
          if (s.amount > 0.009) {
            const paid = (s.payments||[]).reduce((a,p)=>a+p.amount,0);
            const remain = Math.max(0, s.amount - paid);
            if (remain <= 0.009) continue; // fully paid, hide
            const debtorName = profilesMap?.[s.user_id] || s.user_id.slice(0,8);
            rows.push({ key: e.id + ':' + (s.id || 's'), amount: s.amount, remaining: remain, description: e.description, context: `${debtorName} owes you ${currency.format(remain)}`, created_at: e.created_at, debtor_id: s.user_id });
          }
        }
      }
    }
    return rows.sort((a,b)=> new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [expenses, mode, profilesMap, user]);

  if (!user) return null;
  if (items.length === 0) return <p className="text-sm text-slate-500">No matching entries.</p>;
  return (
    <ul className="space-y-2">
      {items.map(it => (
        <ItemRow key={it.key} item={it} mode={mode} />
      ))}
    </ul>
  );
};

const ItemRow: React.FC<{ item: { key: string; amount: number; remaining: number; description: string; context: string; created_at: string; debtor_id?: string; payer_id?: string }; mode: 'you_owe' | 'owed_to_you'; }> = ({ item, mode }) => {
  const { user } = useAuth();
  const [nudging, setNudging] = useState(false);
  const [nudged, setNudged] = useState(false);
  const doNudge = async () => {
    if (!user || !item.debtor_id || nudging || nudged) return;
    setNudging(true);
    // Using column names user_id (recipient) & from_user (sender); adjust if schema differs.
  const message = `Nudge: Please pay ${currency.format(item.remaining)} for ${item.description}`;
  const { error } = await supabaseBrowser.from('notifications').insert({ user_id: item.debtor_id, from_user: user.id, message, payload: { remaining: item.remaining, description: item.description } });
    setNudging(false);
    if (!error) setNudged(true); else alert('Failed to send nudge: '+error.message);
  };
  return (
  <li className="flex items-center justify-between p-3 surface rounded gap-4">
      <div className="min-w-0">
  <p className="text-sm font-medium flex flex-wrap items-center gap-1 text-slate-200">
          {mode==='you_owe' ? (
            <>
              <span>You owe {currency.format(item.remaining)}</span>
              <span className="text-xs text-slate-500">(of {currency.format(item.amount)})</span>
              <span className="text-xs">for {item.description}</span>
            </>
          ) : (
            <>
              <span>{currency.format(item.remaining)} owed to you</span>
              <span className="text-xs text-slate-500">(of {currency.format(item.amount)})</span>
              <span className="text-xs">for {item.description}</span>
            </>
          )}
        </p>
  <p className="text-[11px] text-slate-500">{item.context}</p>
      </div>
      <div className="flex items-center gap-3 shrink-0">
  <p className="text-[10px] text-slate-500">{new Date(item.created_at).toLocaleDateString()}</p>
        {mode==='owed_to_you' && item.debtor_id && (
          <button onClick={doNudge} disabled={nudging || nudged} className={`text-[10px] px-2 py-1 rounded border ${nudged ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-amber-500/20 border-amber-500/40 text-amber-300 hover:bg-amber-500/30'}`}>
            {nudged ? 'Nudged' : nudging ? '...' : '🔔 Nudge'}
          </button>
        )}
        {mode==='you_owe' && item.payer_id && (
          <PendingPayButton splitKey={item.key} remaining={item.remaining} description={item.description} payerId={item.payer_id} />
        )}
      </div>
    </li>
  );
};

const PendingPayButton: React.FC<{ splitKey: string; remaining: number; description: string; payerId: string; }> = ({ splitKey, remaining, description, payerId }) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [amt, setAmt] = useState(remaining.toFixed(2));
  const [saving, setSaving] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    let n = parseFloat(amt); if (!n || n<=0) return;
    if (n > remaining) n = remaining;
    setSaving(true);
    // Need underlying split id: encoded in splitKey e.id:splitId
    const parts = splitKey.split(':');
    const splitId = parts[1];
  // Insert with intermediate status so it still appears for creditor until they confirm.
  const payload: any = { split_id: splitId, amount: n, status: 'awaiting_recipient_confirmation', created_by: user.id };
  if (!payload.created_by) payload.created_by = user.id; // defensive guard
  const { error } = await supabaseBrowser.from('payments').insert(payload);
    setSaving(false);
    if (!error) setOpen(false); else alert('Failed to submit payment: '+error.message);
  };
  return (
    <>
  <button onClick={()=>setOpen(true)} className="text-[10px] px-2 py-1 rounded border border-blue-500 text-blue-400 hover:bg-blue-500/10">I Have Paid</button>
      {open && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="surface rounded shadow-2xl w-full max-w-xs p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium text-slate-200">Record Your Payment</h4>
              <button onClick={()=>setOpen(false)} className="text-xs text-slate-500 hover:text-slate-300">✕</button>
            </div>
            <p className="text-xs text-slate-400">Enter the amount you paid for <strong className="text-slate-200">{description}</strong>. It will be pending until confirmed.</p>
            <form onSubmit={submit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium mb-1 text-slate-300">Amount</label>
                <input type="number" step="0.01" min={0.01} max={remaining} value={amt} onChange={e=>setAmt(e.target.value)} className="w-full px-2 py-1 text-sm" />
                <p className="text-[10px] text-slate-500 mt-1">Remaining: {remaining.toFixed(2)}</p>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={()=>setOpen(false)} className="px-2 py-1 text-[11px] rounded btn-secondary">Cancel</button>
                <button disabled={saving} className="px-3 py-1 text-[11px] rounded btn-primary disabled:opacity-50">{saving?'Saving…':'Submit'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default FilteredSplitList;
