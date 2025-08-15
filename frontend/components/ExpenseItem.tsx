import React from 'react';
import { Expense, ExpenseSplit } from '@/utils/types';
import { PAYMENT_STATUS_META } from '@/utils/paymentStatus';
import { useAuth } from '@/context/AuthContext';

interface Props { expense: Expense; profilesMap?: Record<string,string>; }

const ExpenseItem: React.FC<Props> = ({ expense, profilesMap }) => {
  const { user } = useAuth();
  const mine = user?.id === expense.paid_by;
  const payerName = mine ? 'You' : (profilesMap?.[expense.paid_by] || expense.paid_by.slice(0,8));
  const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

  const mySplit = expense.splits?.find(s => s.user_id === user?.id);
  const totalPaidTowardMySplit = mySplit?.payments?.reduce((a,p)=>a+p.amount,0) || 0;
  const myRemaining = mySplit ? Math.max(0, mySplit.amount - totalPaidTowardMySplit) : 0;

  const owedToMeSplits = mine ? (expense.splits || []).filter(s => s.user_id !== user?.id) : [];

  const statusBadge = () => {
    if (!mySplit) return null;
    if (myRemaining <= 0.009) return <span className="ml-2 badge badge-green">Fully Paid</span>;
    if (totalPaidTowardMySplit > 0) return <span className="ml-2 badge badge-amber">Partially Paid ({currency.format(myRemaining)} remaining)</span>;
    return <span className="ml-2 badge badge-gray">Unpaid</span>;
  };


  return (
  <div className="p-3 surface rounded space-y-2">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-medium text-sm flex items-center">{expense.description} {!mine && statusBadge()}</p>
          <p className="text-xs text-slate-500">{new Date(expense.created_at).toLocaleString()}</p>
          {!mine && mySplit && (
            <p className="text-[11px] text-slate-400 mt-1">
              Paid by {payerName}. You owe {currency.format(mySplit.amount)} {myRemaining > 0.009 && totalPaidTowardMySplit>0 && `(Remaining ${currency.format(myRemaining)})`}
            </p>
          )}
          {mine && owedToMeSplits.length > 0 && (
            <p className="text-[11px] text-slate-400 mt-1">You paid. Others owe you:</p>
          )}
        </div>
        <div className="text-right">
          <p className={`text-sm font-semibold ${mine ? 'text-emerald-400' : 'text-slate-200'}`}>{currency.format(expense.amount)}</p>
          <p className="text-xs text-slate-500">{mine ? 'You paid this' : `Paid by ${payerName}`}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {mine && owedToMeSplits.map(s => {
          const statuses = (s.payments||[]).map(p=>p.status).filter(Boolean) as string[];
          const confirmedPaid = (s.payments||[]).filter(p=>p.status==='completed' || p.status===undefined).reduce((a,p)=>a+p.amount,0);
          const pendingPaid = (s.payments||[]).filter(p=>p.status==='pending' || p.status==='awaiting_recipient_confirmation').reduce((a,p)=>a+p.amount,0);
          const remaining = Math.max(0, s.amount - confirmedPaid - pendingPaid);
          const debtorName = profilesMap?.[s.user_id] || s.user_id.slice(0,8);
          return (
            <div key={s.id} className="flex flex-col text-[10px] px-2 py-1 rounded border border-slate-600 bg-slate-700/40 min-w-[160px]">
              <div className="flex justify-between items-center gap-1 flex-wrap">
                <span className="font-medium truncate mr-1 max-w-[90px]" title={debtorName}>{debtorName}</span>
                <div className="flex gap-1 flex-wrap">
                  {statuses.map((st,i)=> st && PAYMENT_STATUS_META[st as keyof typeof PAYMENT_STATUS_META] && (
                    <span key={i} className={`px-1.5 py-0.5 rounded border ${PAYMENT_STATUS_META[st as keyof typeof PAYMENT_STATUS_META].bg.replace('50','500/20')} ${PAYMENT_STATUS_META[st as keyof typeof PAYMENT_STATUS_META].color.replace('700','300')} ${PAYMENT_STATUS_META[st as keyof typeof PAYMENT_STATUS_META].border.replace('200','500/40')}`}>{PAYMENT_STATUS_META[st as keyof typeof PAYMENT_STATUS_META].short}</span>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-0.5 mt-1">
                <span className="text-slate-400">Share: {currency.format(s.amount)}</span>
                {confirmedPaid>0 && <span className="text-emerald-400">Completed: {currency.format(confirmedPaid)}</span>}
                {pendingPaid>0 && <span className="text-amber-400">Pending: {currency.format(pendingPaid)}</span>}
                {remaining>0.009 && <span className="text-rose-400">Remaining: {currency.format(remaining)}</span>}
                {remaining<=0.009 && pendingPaid===0 && <span className="text-emerald-400">✓ Fully Paid</span>}
              </div>
            </div>
          );
        })}
        {!mine && mySplit && myRemaining > 0.009 && (
          <span className="text-[10px] px-2 py-1 rounded border border-slate-600 bg-slate-700/40 text-slate-300">You owe {currency.format(myRemaining)} (submit from "You Owe" tab)</span>
        )}
      </div>
    </div>
  );
};

export default ExpenseItem;
