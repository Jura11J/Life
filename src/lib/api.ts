import { invoke } from '@tauri-apps/api/tauri';
import {
  Account,
  AccountInput,
  BalancePoint,
  BudgetInput,
  BudgetRow,
  Category,
  CategoryInput,
  CategorySpend,
  DashboardData,
  GoalInput,
  GoalRow,
  OnboardingState,
  SubscriptionInput,
  SubscriptionRow,
  TaskInput,
  TaskRow,
  TransactionInput,
  TransactionList,
  TrendPoint,
} from '../types';

export const api = {
  onboarding: () => invoke<OnboardingState>('onboarding_state'),
  seedDemo: () => invoke<void>('seed_dev_data'),
  dashboard: (year: number, month: number) => invoke<DashboardData>('get_dashboard', { year, month }),
  accounts: {
    list: () => invoke<Account[]>('list_accounts'),
    create: (input: AccountInput) => invoke<Account>('create_account', { input }),
    update: (id: number, input: AccountInput) => invoke<Account>('update_account', { id, input }),
    remove: (id: number) => invoke<void>('delete_account', { id }),
  },
  categories: {
    list: () => invoke<Category[]>('list_categories'),
    create: (input: CategoryInput) => invoke<Category>('create_category', { input }),
    update: (id: number, input: CategoryInput) => invoke<Category>('update_category', { id, input }),
    remove: (id: number) => invoke<void>('delete_category', { id }),
  },
  transactions: {
    list: (
      year: number,
      month: number,
      filters: { category_id?: number | null; account_id?: number | null; search?: string | null } = {},
    ) =>
      invoke<TransactionList>('list_transactions', {
        year,
        month,
        category_id: filters.category_id ?? null,
        account_id: filters.account_id ?? null,
        search: filters.search ?? null,
      }),
    save: (payload: TransactionInput) => invoke('save_transaction', { payload }),
    remove: (id: number) => invoke<void>('delete_transaction', { id }),
  },
  budgets: {
    list: (year: number, month: number) => invoke<BudgetRow[]>('list_budgets', { year, month }),
    upsert: (payload: BudgetInput) => invoke<void>('upsert_budget', { payload }),
  },
  goals: {
    list: () => invoke<GoalRow[]>('list_goals'),
    save: (payload: GoalInput) => invoke<GoalRow>('save_goal', { payload }),
    remove: (id: number) => invoke<void>('delete_goal', { id }),
  },
  subscriptions: {
    list: () => invoke<SubscriptionRow[]>('list_subscriptions'),
    save: (payload: SubscriptionInput) => invoke<SubscriptionRow>('save_subscription', { payload }),
    remove: (id: number) => invoke<void>('delete_subscription', { id }),
  },
  tasks: {
    list: () => invoke<TaskRow[]>('list_tasks'),
    save: (payload: TaskInput) => invoke<TaskRow>('save_task', { payload }),
    remove: (id: number) => invoke<void>('delete_task', { id }),
  },
};

export type {
  Account,
  BalancePoint,
  BudgetRow,
  Category,
  CategorySpend,
  DashboardData,
  GoalRow,
  SubscriptionRow,
  TaskRow,
  TransactionList,
  TrendPoint,
};
