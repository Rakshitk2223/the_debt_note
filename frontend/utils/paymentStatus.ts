export type PaymentLifecycleStatus = 'pending' | 'awaiting_recipient_confirmation' | 'completed' | 'failed';

export interface PaymentStatusMeta {
  label: string;
  short: string;
  color: string;      // text color
  bg: string;         // background classes
  border: string;     // border color classes
}

const BASE = 'px-1.5 py-0.5 rounded text-[10px] font-medium whitespace-nowrap';

export const PAYMENT_STATUS_META: Record<PaymentLifecycleStatus, PaymentStatusMeta> = {
  pending: { label: 'Pending (Debtor Draft)', short: 'Pending', color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' },
  awaiting_recipient_confirmation: { label: 'Awaiting Recipient', short: 'Awaiting', color: 'text-indigo-700', bg: 'bg-indigo-50', border: 'border-indigo-200' },
  completed: { label: 'Completed', short: 'Done', color: 'text-green-700', bg: 'bg-green-50', border: 'border-green-200' },
  failed: { label: 'Failed', short: 'Failed', color: 'text-rose-700', bg: 'bg-rose-50', border: 'border-rose-200' }
};

export function renderStatusBadge(status?: string) {
  if (!status) return null;
  if (!(status in PAYMENT_STATUS_META)) return null;
  const meta = PAYMENT_STATUS_META[status as PaymentLifecycleStatus];
  return `<span class=\"${BASE} ${meta.bg} ${meta.color} ${meta.border} border\">${meta.short}</span>`;
}
