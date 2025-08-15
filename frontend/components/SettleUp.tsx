"use client";
import React, { useMemo, useState } from 'react';
import { Expense } from '@/utils/types';
import { useAuth } from '@/context/AuthContext';
import { supabaseBrowser } from '@/utils/supabase/client';

interface Props { expenses: Expense[]; groupId: string; onSettled: () => void; profilesMap?: Record<string,string>; }

interface DebtPair { from: string; to: string; amount: number; }

// Build pairwise net debts (direct who owes whom) without optimization, respecting settlement payments which reduce debts.
function computePairwiseDebts(expenses: Expense[]): DebtPair[] {
  const matrix: Record<string, Record<string, number>> = {};
  for (const exp of expenses) {
    const splits = exp.splits || [];
    const isSettlement = exp.description?.toLowerCase().startsWith('settlement');
    if (!isSettlement) {
      for (const s of splits) {
        if (s.user_id === exp.paid_by) continue;
        if (!matrix[s.user_id]) matrix[s.user_id] = {};
        if (!matrix[s.user_id][exp.paid_by]) matrix[s.user_id][exp.paid_by] = 0;
        matrix[s.user_id][exp.paid_by] += s.amount; // user owes payer
      }
    } else {
      // Settlement expense: paid_by paid receiver (splits has receiver); reduce existing debt from payer -> receiver or increase reverse if overpaid
      const receiver = splits.find(s => s.user_id !== exp.paid_by);
      if (receiver) {
        const from = exp.paid_by; // payer gave money
        const to = receiver.user_id; // receiver received money
        // This should decrease from's debt to to; equivalently reduce matrix[from][to]
        if (!matrix[from]) matrix[from] = {};
        if (!matrix[from][to]) matrix[from][to] = 0;
        matrix[from][to] -= receiver.amount; // negative means from is now owed
      }
    }
  }
  // Net opposing debts
  const pairs: DebtPair[] = [];
  const users = Object.keys(matrix);
  for (const a of users) {
    for (const b of Object.keys(matrix[a])) {
      const ab = matrix[a][b];
      const ba = matrix[b]?.[a] || 0;
      if (ab <= 0 && ba <= 0) continue;
      if (ab > ba) {
        const net = ab - ba;
        if (net > 0.009) pairs.push({ from: a, to: b, amount: parseFloat(net.toFixed(2)) });
      }
    }
  }
  // Remove duplicates (a owes b OR b owes a already handled by netting logic)
  return pairs;
}

const SettleUp: React.FC<Props> = ({ expenses, groupId, onSettled, profilesMap }) => {
  const { user } = useAuth();
  const [settling, setSettling] = useState(false);
  const [modal, setModal] = useState<null | { from: string; to: string; amount: number; input: string }>(null);
  const currency = useMemo(() => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }), []);

  const nameFor = (id: string) => {
    if (id === user?.id) return 'You';
    return (profilesMap && profilesMap[id]) || id.slice(0, 8);
  };
  const debts = useMemo(() => computePairwiseDebts(expenses), [expenses]);
  const myDebts = debts.filter(d => d.from === user?.id || d.to === user?.id);

  const performSettlement = async (from: string, to: string, amount: number) => {
    if (!user) return;
    setSettling(true);
    try {
      // Create settlement expense: paid_by = payer (from), single split for receiver
      const description = `Settlement: ${from} -> ${to}`;
      const { data: expIns, error: expErr } = await supabaseBrowser
        .from('expenses')
        .insert({ description, amount, paid_by: from, group_id: groupId })
        .select('id')
        .single();
      if (expErr || !expIns) throw new Error(expErr?.message || 'expense insert failed');
      const split = { expense_id: expIns.id, user_id: to, amount };
      const { error: splitErr } = await supabaseBrowser.from('expense_splits').insert(split as any);
      if (splitErr) throw new Error(splitErr.message);
      onSettled();
      setModal(null);
    } catch (e:any) {
      alert('Settlement failed: ' + e.message);
    } finally {
      setSettling(false);
    }
  };

  if (!user) return null;
  if (debts.length === 0) return <div className="text-xs text-gray-500">All settled.</div>;

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">Settle Up</h3>
      <p className="text-xs text-gray-500">Individual outstanding debts:</p>
      <ul className="space-y-2">
        {myDebts.length === 0 && <li className="text-xs text-gray-500">You are settled—others owe among themselves.</li>}
        {myDebts.map(d => {
          const youAreDebtor = d.from === user.id;
          const debtorName = nameFor(d.from);
            const creditorName = nameFor(d.to);
          const line = youAreDebtor
            ? `You owe ${creditorName} ${currency.format(d.amount)}`
            : `${debtorName} owes you ${currency.format(d.amount)}`;
          return (
            <li key={d.from+'=>'+d.to} className="flex items-center justify-between bg-white border rounded p-2">
              <span className="text-sm">{line}</span>
              {youAreDebtor && (
                <button onClick={() => setModal({ from: d.from, to: d.to, amount: d.amount, input: d.amount.toFixed(2) })} className="text-xs px-2 py-1 rounded bg-indigo-600 text-white">Settle</button>
              )}
            </li>
          );
        })}
      </ul>
      {modal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded shadow-lg w-full max-w-sm p-4 space-y-4">
            <h4 className="font-medium text-sm">Record Payment</h4>
            <p className="text-xs text-gray-600">{nameFor(modal.from)} will pay {nameFor(modal.to)}.</p>
            <div className="space-y-1">
              <label className="text-xs text-gray-500 uppercase tracking-wide">Amount</label>
              <input type="number" min={0.01} step={0.01} max={modal.amount} value={modal.input}
                onChange={e => setModal(m => m ? { ...m, input: e.target.value } : m)}
                className="w-full border rounded px-2 py-1 text-sm" />
              <p className="text-[10px] text-gray-400">Max: {currency.format(modal.amount)}</p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button disabled={settling} onClick={() => setModal(null)} className="text-xs px-3 py-1 rounded border">Cancel</button>
              <button disabled={settling || !modal.input || parseFloat(modal.input) <= 0} onClick={() => performSettlement(modal.from, modal.to, Math.min(parseFloat(modal.input), modal.amount))} className="text-xs px-3 py-1 rounded bg-indigo-600 text-white disabled:opacity-50">{settling ? 'Saving...' : 'Confirm'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettleUp;
