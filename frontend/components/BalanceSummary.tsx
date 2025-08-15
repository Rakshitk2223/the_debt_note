"use client";
import React, { useMemo } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Expense, ExpenseSplit } from '@/utils/types';

interface Props { expenses: Expense[]; }

const BalanceSummary: React.FC<Props> = ({ expenses }) => {
  const { user } = useAuth();

  const currency = useMemo(() => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }), []);

  const { othersOweYou, youOwe, netTotal } = useMemo(() => {
    if (!user || !expenses?.length) return { othersOweYou: 0, youOwe: 0, netTotal: 0 };
    let othersOweYouAcc = 0;
    let youOweAcc = 0;
    for (const exp of expenses) {
      const splits = exp.splits as ExpenseSplit[] | undefined;
      if (!splits?.length) continue;
      // Ignore settlement-labeled pseudo expenses entirely for simplicity
      if (exp.description?.toLowerCase().startsWith('settlement')) continue;
      if (exp.paid_by === user.id) {
        for (const s of splits) {
          if (s.user_id === user.id) continue; // skip self
          const paid = (s.payments || []).filter(p=>p.status==='completed' || p.status===undefined).reduce((a,p)=>a+p.amount,0);
          const remain = s.amount - paid;
            if (remain > 0.009) othersOweYouAcc += remain;
        }
      } else {
        const mine = splits.find(s => s.user_id === user.id);
        if (mine) {
          const paid = (mine.payments || []).filter(p=>p.status==='completed' || p.status===undefined).reduce((a,p)=>a+p.amount,0);
          const remain = mine.amount - paid;
          if (remain > 0.009) youOweAcc += remain;
        }
      }
    }
    return { othersOweYou: othersOweYouAcc, youOwe: youOweAcc, netTotal: othersOweYouAcc - youOweAcc };
  }, [expenses, user]);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-xl">
      <div className="p-4 rounded surface border-slate-700">
        <p className="text-[11px] uppercase font-medium text-emerald-400 tracking-wide">Others owe you</p>
        <p className="text-xl font-semibold text-slate-100">{currency.format(othersOweYou)}</p>
      </div>
      <div className="p-4 rounded surface border-slate-700">
        <p className="text-[11px] uppercase font-medium text-rose-400 tracking-wide">You owe</p>
        <p className="text-xl font-semibold text-slate-100">{currency.format(youOwe)}</p>
      </div>
      <div className="p-4 rounded surface border-slate-700">
        <p className="text-[11px] uppercase font-medium text-blue-400 tracking-wide">Net total</p>
        <p className="text-xl font-semibold text-slate-100">{currency.format(netTotal)}</p>
      </div>
    </div>
  );
};

export default BalanceSummary;
