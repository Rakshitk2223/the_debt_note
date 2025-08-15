"use client";
import React, { useState, useMemo, useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useForm } from 'react-hook-form';
import { supabaseBrowser } from '@/utils/supabase/client';
import { useAuth } from '@/context/AuthContext';

interface FormValues { description: string; amount: number; }
interface Props { onAdded: () => void; groupId: string; memberIds: string[]; profilesMap?: Record<string,string>; }

const AddExpenseModal: React.FC<Props> = ({ onAdded, groupId, memberIds, profilesMap }) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [splitMode, setSplitMode] = useState<'equal' | 'custom'>('equal');
  const [included, setIncluded] = useState<Record<string, boolean>>({});
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  // Track fields that have ever had a positive manual value so we don't auto-fill them later if cleared
  const hadPositiveRef = useRef<Record<string, boolean>>({});
  const { register, handleSubmit, formState: { isSubmitting }, reset, watch } = useForm<FormValues>({ defaultValues: { description: '', amount: 0 } });
  const currency = useMemo(() => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }), []);

  const watchedAmount = watch('amount') || 0;
  const customTotal = useMemo(() => Object.values(customAmounts).reduce((acc,v)=>acc + (parseFloat(v)||0),0), [customAmounts]);
  const overLimit = splitMode==='custom' && customTotal > watchedAmount + 0.0001;
  const equalRequiredNotMet = splitMode==='custom' && watchedAmount > 0 && Math.abs(customTotal - watchedAmount) > 0.01 && !overLimit; // under but not equal

  // Custom split handlers
  const handleCustomChange = (id: string, val: string) => {
    setCustomAmounts(prev => ({ ...prev, [id]: val }));
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      hadPositiveRef.current[id] = true;
    }
  };

  const handleCustomBlur = (id: string) => {
    if (splitMode !== 'custom') return;
    if (!watchedAmount || watchedAmount <= 0) return;
    const val = customAmounts[id];
    // Don't trigger auto-fill when user just cleared this field (they likely want to edit it next)
    if (val === '' || parseFloat(val || '0') <= 0) return;

    const participants = memberIds;
    const positiveIds = participants.filter(pid => parseFloat(customAmounts[pid] || '0') > 0);
    if (positiveIds.length !== participants.length - 1) return; // need exactly one remaining
    const remainingId = participants.find(pid => !(parseFloat(customAmounts[pid] || '0') > 0));
    if (!remainingId) return;
    // Only auto-fill if that remaining field has NEVER had a positive value before
    if (hadPositiveRef.current[remainingId]) return;
    const sumPositives = positiveIds.reduce((a,pid)=> a + (parseFloat(customAmounts[pid])||0),0);
    const remainder = watchedAmount - sumPositives;
    if (remainder < 0) return; // over-limit scenario; user must adjust manually
    setCustomAmounts(prev => ({ ...prev, [remainingId]: remainder.toFixed(2) }));
  };

  const toggleIncluded = (id: string) => setIncluded(prev => ({ ...prev, [id]: !prev[id] }));
  const onCustomChange = handleCustomChange; // keep existing reference name for JSX usage

  const onSubmit = async (values: FormValues) => {
    if (!user) return;
    if (!groupId) {
      alert('Select a group first');
      return;
    }
    const { description } = values;
    const amount = Number(values.amount);
    if (!description || !amount || amount <= 0) return;
    // Determine splits
    let splits: { user_id: string; amount: number }[] = [];
    if (splitMode === 'equal') {
      const participants = memberIds.filter(id => included[id] || Object.keys(included).length === 0); // if none toggled yet, assume all
      const shareCount = participants.length || 1;
      const rawShare = amount / shareCount;
      splits = participants.map((id, idx) => ({
        user_id: id,
        amount: idx === shareCount - 1 ? parseFloat((amount - rawShare * (shareCount - 1)).toFixed(2)) : parseFloat(rawShare.toFixed(2))
      }));
    } else {
      // custom
      if (overLimit) return; // blocked by disabled button too
      let sum = 0;
      const parsed: { user_id: string; amount: number }[] = [];
      memberIds.forEach(id => {
        const v = parseFloat(customAmounts[id] || '0');
        if (v > 0) { parsed.push({ user_id: id, amount: parseFloat(v.toFixed(2)) }); sum += v; }
      });
      if (Math.abs(sum - amount) > 0.01) return; // require exact
      splits = parsed;
    }

    // Insert expense
    const { data: expIns, error: expErr } = await supabaseBrowser
      .from('expenses')
      .insert({ description, amount, paid_by: user.id, group_id: groupId })
      .select('id')
      .single();
    if (expErr || !expIns) {
      console.error(expErr);
      alert('Failed to add expense: ' + expErr?.message);
      return;
    }
  const shares = splits.map(s => ({ expense_id: expIns.id, ...s }));
  const { error: splitErr } = await supabaseBrowser.from('expense_splits').insert(shares);
    if (splitErr) {
      console.error(splitErr);
      alert('Failed to add splits: ' + splitErr.message);
      return;
    }
  reset();
  setSplitMode('equal');
  setIncluded({});
  setCustomAmounts({});
  hadPositiveRef.current = {};
    setOpen(false);
    onAdded();
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button className="px-3 py-2 rounded btn-primary text-sm">Add Expense</button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md surface rounded-lg shadow-2xl p-6 space-y-4">
          <Dialog.Title className="text-lg font-semibold text-slate-100">New Expense</Dialog.Title>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300">Description</label>
              <input className="mt-1 w-full px-3 py-2" {...register('description', { required: true })} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300">Amount</label>
              <input type="number" step="0.01" className="mt-1 w-full px-3 py-2" {...register('amount', { valueAsNumber: true, required: true, min: 0.01 })} />
            </div>
            <div className="space-y-2">
              <div className="flex gap-4 text-sm">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="radio" name="splitMode" value="equal" checked={splitMode==='equal'} onChange={() => setSplitMode('equal')} />
                  Split Equally
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="radio" name="splitMode" value="custom" checked={splitMode==='custom'} onChange={() => setSplitMode('custom')} />
                  Split by Specific Amounts
                </label>
              </div>
              {splitMode === 'equal' && (
                <div className="border border-slate-600 rounded p-2 max-h-48 overflow-y-auto space-y-1 bg-slate-700/40">
                  <p className="text-xs text-slate-400">Select participants to include. If none selected yet, all members are included. Share recalculated automatically.</p>
                  {memberIds.map(id => (
                    <label key={id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={included[id] || false} onChange={() => toggleIncluded(id)} />
                      <span>{profilesMap?.[id] || id.slice(0,8)}</span>
                    </label>
                  ))}
                  <EqualSplitPreview amount={Number((document.querySelector('input[name="amount"]') as HTMLInputElement)?.value) || 0} members={memberIds.filter(id => included[id] || Object.keys(included).length === 0)} currency={currency} />
                </div>
              )}
              {splitMode === 'custom' && (
                <div className="border border-slate-600 rounded p-2 max-h-64 overflow-y-auto space-y-2 bg-slate-700/40">
                  <p className="text-xs text-slate-400">Enter exact amounts each participant owes. Total must equal the expense amount.</p>
                  {memberIds.map(id => (
                    <div key={id} className="flex items-center gap-2 text-sm">
                      <span className="w-32 truncate text-slate-300">{profilesMap?.[id] || id.slice(0,8)}</span>
                      <input
                        type="number"
                        step="0.01"
                        className="flex-1 px-2 py-1"
                        value={customAmounts[id] || ''}
                        onChange={e => onCustomChange(id, e.target.value)}
                        onBlur={() => handleCustomBlur(id)}
                      />
                    </div>
                  ))}
                  <CustomTotals amounts={customAmounts} currency={currency} />
                </div>
              )}
            </div>
            <div className="flex justify-between pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm rounded btn-secondary">Cancel</button>
              <button disabled={isSubmitting || !user || overLimit || equalRequiredNotMet} className="px-4 py-2 rounded btn-primary text-sm disabled:opacity-50">
                {isSubmitting ? 'Saving…' : 'Save'}
              </button>
            </div>
            {splitMode==='custom' && watchedAmount>0 && (
              <div className="text-xs">
                {overLimit && <p className="text-rose-400 font-medium">Total splits cannot exceed the expense amount.</p>}
                {!overLimit && equalRequiredNotMet && <p className="text-amber-400">Custom total {currency.format(customTotal)} is less than expense amount {currency.format(watchedAmount)}.</p>}
                {!overLimit && !equalRequiredNotMet && Math.abs(customTotal - watchedAmount) < 0.01 && <p className="text-emerald-400">Custom total matches expense amount.</p>}
              </div>
            )}
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

// Helper component to show running total for custom splits
const CustomTotals: React.FC<{ amounts: Record<string,string>; currency: Intl.NumberFormat }> = ({ amounts, currency }) => {
  const total = Object.values(amounts).reduce((acc, v) => acc + (parseFloat(v) || 0), 0);
  return <p className="text-xs text-gray-500">Current custom total: <strong>{currency.format(total)}</strong></p>;
};

const EqualSplitPreview: React.FC<{ amount: number; members: string[]; currency: Intl.NumberFormat }> = ({ amount, members, currency }) => {
  if (!amount || !members.length) return null;
  const share = amount / members.length;
  return <p className="text-[10px] text-gray-400">Per-person share (preview): {currency.format(share)}</p>;
};

export default AddExpenseModal;
