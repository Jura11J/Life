export type ViewName =
  | 'dashboard'
  | 'transactions'
  | 'budget'
  | 'goals'
  | 'subscriptions'
  | 'tasks'
  | 'categories'
  | 'accounts';

export interface OnboardingState {
  has_accounts: boolean;
  has_categories: boolean;
}

export interface Account {
  id: number;
  name: string;
  kind: string;
  initial_balance: number;
  balance: number;
}

export interface AccountInput {
  name: string;
  kind: string;
  initial_balance: number;
}

export interface Category {
  id: number;
  name: string;
  parent_id: number | null;
}

export interface CategoryInput {
  name: string;
  parent_id: number | null;
}

export interface TransactionInput {
  id?: number;
  occurred_on: string;
  description: string;
  category_id: number;
  account_id: number;
  amount: number;
}

export interface TransactionView {
  id: number;
  occurred_on: string;
  description: string;
  category: string;
  category_id: number;
  account: string;
  account_id: number;
  amount: number;
}

export interface TransactionTotals {
  income: number;
  expenses: number;
  net: number;
}

export interface TransactionList {
  rows: TransactionView[];
  totals: TransactionTotals;
}

export interface BudgetInput {
  category_id: number;
  year: number;
  month: number;
  planned_amount: number;
}

export interface BudgetRow {
  category_id: number;
  category: string;
  planned: number;
  spent: number;
  remaining: number;
  over_budget: boolean;
}

export interface GoalInput {
  id?: number;
  name: string;
  target_amount: number;
  current_amount: number;
  deadline?: string | null;
}

export interface GoalRow {
  id: number;
  name: string;
  target_amount: number;
  current_amount: number;
  deadline?: string | null;
}

export interface SubscriptionInput {
  id?: number;
  name: string;
  amount: number;
  frequency: 'monthly' | 'yearly' | string;
  next_payment_date: string;
  category_id?: number | null;
}

export interface SubscriptionRow {
  id: number;
  name: string;
  amount: number;
  frequency: string;
  next_payment_date: string;
  category_id: number | null;
  category: string | null;
  monthly_cost: number;
  yearly_cost: number;
}

export interface TaskInput {
  id?: number;
  title: string;
  category?: string | null;
  due_date?: string | null;
  status: 'todo' | 'done' | 'archived' | string;
}

export interface TaskRow {
  id: number;
  title: string;
  category?: string | null;
  due_date?: string | null;
  status: string;
}

export interface CategorySpend {
  category: string;
  amount: number;
}

export interface TrendPoint {
  label: string;
  income: number;
  expenses: number;
  net: number;
}

export interface BalancePoint {
  date: string;
  balance: number;
}

export interface DashboardData {
  month: number;
  year: number;
  total_balance: number;
  income: number;
  expenses: number;
  net: number;
  budget: BudgetRow[];
  goals: GoalRow[];
  subscriptions: SubscriptionRow[];
  category_spend: CategorySpend[];
  trend: TrendPoint[];
  balance_trend: BalancePoint[];
}
