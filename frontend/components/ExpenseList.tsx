"use client";
import React, { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/utils/supabase/client';
import { Expense, ExpenseSplit, Payment } from '@/utils/types';
import ExpenseItem from './ExpenseItem';

interface Props { refreshSignal: number; groupId?: string; profilesMap?: Record<string,string>; onData?: (expenses: Expense[])=>void; }
const ExpenseList: React.FC<Props> = ({ refreshSignal, groupId, profilesMap, onData }) => {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    let query = supabaseBrowser
      .from('expenses')
  .select('id, description, amount, paid_by, created_at, group_id, expense_splits(id, user_id, amount, payments(id, amount, status, created_by, created_at))')
      .order('created_at', { ascending: false })
      .limit(100);
    if (groupId) query = query.eq('group_id', groupId);
    const { data, error } = await query;
    if (!error && data) {
      const mapped = data.map((e: any) => ({
        id: e.id,
        description: e.description,
        amount: Number(e.amount),
        paid_by: e.paid_by,
        created_at: e.created_at,
        group_id: e.group_id,
        splits: (e.expense_splits || []).map((s: any) => ({
          id: s.id,
          expense_id: e.id,
          user_id: s.user_id,
          amount: Number(s.amount),
          payments: (s.payments || []).map((p: any) => ({ id: p.id, split_id: s.id, amount: Number(p.amount), status: p.status, created_by: p.created_by, created_at: p.created_at })) as Payment[]
        })) as ExpenseSplit[]
      }));
      setExpenses(mapped);
      onData?.(mapped);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [refreshSignal, groupId]);
  useEffect(() => {
    const channel = supabaseBrowser.channel('expenses-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expense_splits' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, () => load())
      .subscribe();
    return () => { supabaseBrowser.removeChannel(channel); };
  }, []);

  if (loading) return <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-12 skeleton" />)}</div>;
  if (expenses.length === 0) return <p className="text-sm text-slate-500">No expenses yet.</p>;
  return (
    <div className="space-y-2">
  {expenses.map(e => <ExpenseItem key={e.id} expense={e} profilesMap={profilesMap} />)}
    </div>
  );
};

export default ExpenseList;
