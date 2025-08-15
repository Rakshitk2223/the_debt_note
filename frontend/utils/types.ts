export interface Profile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  nickname?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Expense {
  id: string;
  description: string;
  amount: number; // total amount
  paid_by: string; // profile id
  created_at: string;
  updated_at?: string;
  group_id: string; // non-null per schema
  splits?: ExpenseSplit[];
}

export interface ExpenseSplit {
  id: number; // int/serial
  expense_id: string; // uuid fk to expenses.id
  user_id: string; // who owes this portion
  amount: number; // positive share owed
  created_at?: string;
  payments?: Payment[]; // payments applied toward this split
}

export interface Payment {
  id: number; // int/serial
  split_id: number; // fk to expense_splits.id
  amount: number; // numeric
  status?: 'pending' | 'awaiting_recipient_confirmation' | 'completed' | 'failed';
  created_by?: string; // who initiated the payment (debtor or creditor)
  created_at: string; // timestamptz
}

export interface BalanceSummaryData {
  netOwed: number; // Others owe me (positive means others owe me)
  netOwes: number; // I owe others
  netTotal: number; // netOwed - netOwes
}

export interface Group {
  id: string;          // uuid
  name: string;        // text
  created_by: string;  // uuid (profiles.id)
  created_at: string;  // timestamptz ISO string
}

export interface GroupMember {
  group_id: string; // uuid
  user_id: string;  // uuid
}
