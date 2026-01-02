import { useEffect, useMemo, useRef, useState } from 'react';
import './index.css';
import { api } from './lib/api';
import {
  Account,
  AccountInput,
  BudgetInput,
  BudgetRow,
  Category,
  CategoryInput,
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
  ViewName,
} from './types';
import { DashboardView } from './views/DashboardView';
import { TransactionsView } from './views/TransactionsView';
import { BudgetView } from './views/BudgetView';
import { GoalsView } from './views/GoalsView';
import { SubscriptionsView } from './views/SubscriptionsView';
import { TasksView } from './views/TasksView';
import { CategoriesView } from './views/CategoriesView';
import { AccountsView } from './views/AccountsView';
import { OnboardingView } from './views/OnboardingView';

type DrawerState =
  | { type: 'transaction'; payload?: TransactionInput }
  | { type: 'budget'; payload?: BudgetInput }
  | { type: 'goal'; payload?: GoalInput }
  | { type: 'subscription'; payload?: SubscriptionInput }
  | { type: 'task'; payload?: TaskInput }
  | { type: 'account'; payload?: AccountInput & { id?: number } }
  | { type: 'category'; payload?: CategoryInput & { id?: number } }
  | null;

const months = [
  'Styczeń',
  'Luty',
  'Marzec',
  'Kwiecień',
  'Maj',
  'Czerwiec',
  'Lipiec',
  'Sierpień',
  'Wrzesień',
  'Październik',
  'Listopad',
  'Grudzień',
];

function pad(n: number) {
  return n.toString().padStart(2, '0');
}

export default function App() {
  const [view, setView] = useState<ViewName>('dashboard');
  const [year, setYear] = useState<number>(2026);
  const [month, setMonth] = useState<number>(1);
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [onboarding, setOnboarding] = useState<OnboardingState | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [transactions, setTransactions] = useState<TransactionList | null>(null);
  const [budgets, setBudgets] = useState<BudgetRow[]>([]);
  const [goals, setGoals] = useState<GoalRow[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [txFilters, setTxFilters] = useState<{ category_id: number | null; account_id: number | null; search: string }>({
    category_id: null,
    account_id: null,
    search: '',
  });
  const [banner, setBanner] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);

  const monthLabel = useMemo(() => `${months[month - 1]} ${year}`, [month, year]);

  const showError = (err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    setBanner(msg);
    setTimeout(() => setBanner(null), 4000);
  };

  const loadCore = async () => {
    try {
      setLoading(true);
      const [onb, acc, cat] = await Promise.all([api.onboarding(), api.accounts.list(), api.categories.list()]);
      setOnboarding(onb);
      setAccounts(acc);
      setCategories(cat);

      if (onb.has_accounts && onb.has_categories) {
        await Promise.all([refreshDashboard(year, month), refreshBudgets(year, month), refreshTransactions(year, month)]);
        refreshStatic();
      }
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  };

  const refreshDashboard = async (y: number, m: number) => {
    try {
      const data = await api.dashboard(y, m);
      setDashboard(data);
    } catch (err) {
      showError(err);
    }
  };

  const refreshTransactions = async (y: number, m: number) => {
    try {
      const data = await api.transactions.list(y, m, {
        category_id: txFilters.category_id,
        account_id: txFilters.account_id,
        search: txFilters.search.trim() === '' ? null : txFilters.search,
      });
      setTransactions(data);
    } catch (err) {
      showError(err);
    }
  };

  const refreshBudgets = async (y: number, m: number) => {
    try {
      const rows = await api.budgets.list(y, m);
      setBudgets(rows);
    } catch (err) {
      showError(err);
    }
  };

  const refreshStatic = async () => {
    try {
      const [g, s, t] = await Promise.all([api.goals.list(), api.subscriptions.list(), api.tasks.list()]);
      setGoals(g);
      setSubscriptions(s);
      setTasks(t);
    } catch (err) {
      showError(err);
    }
  };

  const refreshAccounts = async () => {
    const acc = await api.accounts.list().catch(() => []);
    setAccounts(acc);
  };

  const refreshCategories = async () => {
    const cat = await api.categories.list().catch(() => []);
    setCategories(cat);
  };

  useEffect(() => {
    loadCore();
  }, []);

  useEffect(() => {
    if (onboarding?.has_accounts && onboarding?.has_categories) {
      refreshDashboard(year, month);
      refreshBudgets(year, month);
      refreshTransactions(year, month);
    }
  }, [year, month, onboarding]);

  useEffect(() => {
    if (onboarding?.has_accounts && onboarding?.has_categories) {
      refreshTransactions(year, month);
    }
  }, [txFilters]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setDrawer({
          type: 'transaction',
          payload: {
            occurred_on: `${year}-${pad(month)}-01`,
            description: '',
            category_id: categories[0]?.id ?? 0,
            account_id: accounts[0]?.id ?? 0,
            amount: 0,
          },
        });
      }
      if (e.key === '/' && document.activeElement !== searchRef.current) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [year, month, categories, accounts]);

  const handleTxFiltersChange = (filters: { category_id?: number | null; account_id?: number | null; search?: string }) => {
    setTxFilters((prev) => ({
      category_id: filters.category_id ?? prev.category_id,
      account_id: filters.account_id ?? prev.account_id,
      search: filters.search ?? prev.search,
    }));
  };

  const handleSaveTransaction = async (payload: TransactionInput) => {
    try {
      await api.transactions.save(payload);
      await Promise.all([refreshTransactions(year, month), refreshDashboard(year, month), refreshBudgets(year, month)]);
      setDrawer(null);
    } catch (err) {
      showError(err);
    }
  };

  const handleSaveBudget = async (payload: BudgetInput) => {
    try {
      await api.budgets.upsert(payload);
      await refreshBudgets(year, month);
      setDrawer(null);
    } catch (err) {
      showError(err);
    }
  };

  const handleSaveGoal = async (payload: GoalInput) => {
    try {
      await api.goals.save(payload);
      await refreshStatic();
      setDrawer(null);
    } catch (err) {
      showError(err);
    }
  };

  const handleSaveSubscription = async (payload: SubscriptionInput) => {
    try {
      await api.subscriptions.save(payload);
      await refreshStatic();
      await refreshDashboard(year, month);
      setDrawer(null);
    } catch (err) {
      showError(err);
    }
  };

  const handleSaveTask = async (payload: TaskInput) => {
    try {
      await api.tasks.save(payload);
      await refreshStatic();
      setDrawer(null);
    } catch (err) {
      showError(err);
    }
  };

  const handleSaveAccount = async (payload: AccountInput, id?: number) => {
    try {
      if (id) {
        await api.accounts.update(id, payload);
      } else {
        await api.accounts.create(payload);
      }
      await refreshAccounts();
      await refreshDashboard(year, month);
      setOnboarding((prev) => (prev ? { ...prev, has_accounts: true } : prev));
      setDrawer(null);
    } catch (err) {
      showError(err);
    }
  };

  const handleSaveCategory = async (payload: CategoryInput, id?: number) => {
    try {
      if (id) {
        await api.categories.update(id, payload);
      } else {
        await api.categories.create(payload);
      }
      await refreshCategories();
      setOnboarding((prev) => (prev ? { ...prev, has_categories: true } : prev));
      setDrawer(null);
    } catch (err) {
      showError(err);
    }
  };

  const handleDeleteCategory = async (id: number) => {
    try {
      await api.categories.remove(id);
      await refreshCategories();
    } catch (err) {
      showError(err);
    }
  };

  const handleToggleTask = async (task: TaskRow) => {
    const nextStatus = task.status === 'done' ? 'todo' : 'done';
    await handleSaveTask({ ...task, status: nextStatus });
  };

  const onboardingComplete = onboarding?.has_accounts && onboarding?.has_categories;

  const renderContent = () => {
    switch (view) {
      case 'dashboard':
        return (
          <DashboardView
            data={dashboard}
            monthLabel={monthLabel}
            onAddTransaction={() =>
              setDrawer({
                type: 'transaction',
                payload: {
                  occurred_on: `${year}-${pad(month)}-01`,
                  description: '',
                  category_id: categories[0]?.id ?? 0,
                  account_id: accounts[0]?.id ?? 0,
                  amount: 0,
                },
              })
            }
            onAddGoal={() => setDrawer({ type: 'goal', payload: { name: '', target_amount: 0, current_amount: 0, deadline: null } })}
            onAddSubscription={() => setDrawer({ type: 'subscription', payload: { name: '', amount: 0, frequency: 'monthly', next_payment_date: `${year}-${pad(month)}-05`, category_id: null } })}
          />
        );
      case 'transactions':
        return (
          <TransactionsView
            data={transactions}
            categories={categories}
            accounts={accounts}
            filters={txFilters}
            search={txFilters.search}
            onFiltersChange={handleTxFiltersChange}
            onAdd={() =>
              setDrawer({
                type: 'transaction',
                payload: {
                  occurred_on: `${year}-${pad(month)}-01`,
                  description: '',
                  category_id: categories[0]?.id ?? 0,
                  account_id: accounts[0]?.id ?? 0,
                  amount: 0,
                },
              })
            }
            onEdit={(row) =>
              setDrawer({
                type: 'transaction',
                payload: {
                  id: row.id,
                  occurred_on: row.occurred_on,
                  description: row.description,
                  category_id: row.category_id,
                  account_id: row.account_id,
                  amount: row.amount,
                },
              })
            }
          />
        );
      case 'budget':
        return (
          <BudgetView
            budgets={budgets}
            categories={categories}
            onAdd={() => setDrawer({ type: 'budget', payload: { category_id: categories[0]?.id ?? 0, month, year, planned_amount: 0 } })}
            onEdit={(categoryId, planned = 0) => setDrawer({ type: 'budget', payload: { category_id: categoryId, month, year, planned_amount: planned } })}
          />
        );
      case 'goals':
        return <GoalsView goals={goals} onAdd={() => setDrawer({ type: 'goal', payload: { name: '', target_amount: 0, current_amount: 0, deadline: null } })} onEdit={(g) => setDrawer({ type: 'goal', payload: g })} />;
      case 'subscriptions':
        return (
          <SubscriptionsView
            subscriptions={subscriptions}
            onAdd={() => setDrawer({ type: 'subscription', payload: { name: '', amount: 0, frequency: 'monthly', next_payment_date: `${year}-${pad(month)}-05`, category_id: null } })}
            onEdit={(s) =>
              setDrawer({
                type: 'subscription',
                payload: {
                  id: s.id,
                  name: s.name,
                  amount: s.amount,
                  frequency: s.frequency as 'monthly' | 'yearly',
                  next_payment_date: s.next_payment_date,
                  category_id: s.category_id,
                },
              })
            }
          />
        );
      case 'tasks':
        return (
          <TasksView
            tasks={tasks}
            onAdd={() => setDrawer({ type: 'task', payload: { title: '', status: 'todo', category: '', due_date: null } })}
            onToggle={handleToggleTask}
            onEdit={(t) =>
              setDrawer({
                type: 'task',
                payload: {
                  id: t.id,
                  title: t.title,
                  status: t.status as 'todo' | 'done' | 'archived',
                  category: t.category ?? '',
                  due_date: t.due_date ?? null,
                },
              })
            }
          />
        );
      case 'categories':
        return (
          <CategoriesView
            categories={categories}
            onAdd={() => setDrawer({ type: 'category', payload: { name: '', parent_id: null } })}
            onDelete={handleDeleteCategory}
          />
        );
      case 'accounts':
        return (
          <AccountsView
            accounts={accounts}
            onAdd={() => setDrawer({ type: 'account', payload: { name: '', kind: '', initial_balance: 0 } })}
            onEdit={(acc) =>
              setDrawer({
                type: 'account',
                payload: { id: acc.id, name: acc.name, kind: acc.kind, initial_balance: acc.initial_balance },
              })
            }
          />
        );
      default:
        return null;
    }
  };

  const renderDrawer = () => {
    if (!drawer) return null;

    switch (drawer.type) {
      case 'transaction':
        return (
          <TransactionDrawer
            initial={
              drawer.payload ?? {
                occurred_on: `${year}-${pad(month)}-01`,
                description: '',
                category_id: categories[0]?.id ?? 0,
                account_id: accounts[0]?.id ?? 0,
                amount: 0,
              }
            }
            accounts={accounts}
            categories={categories}
            onSave={handleSaveTransaction}
            onClose={() => setDrawer(null)}
          />
        );
      case 'budget':
        return (
          <BudgetDrawer
            initial={drawer.payload ?? { category_id: categories[0]?.id ?? 0, month, year, planned_amount: 0 }}
            categories={categories}
            onSave={handleSaveBudget}
            onClose={() => setDrawer(null)}
          />
        );
      case 'goal':
        return (
          <GoalDrawer
            initial={drawer.payload ?? { name: '', target_amount: 0, current_amount: 0, deadline: null }}
            onSave={handleSaveGoal}
            onClose={() => setDrawer(null)}
          />
        );
      case 'subscription':
        return (
          <SubscriptionDrawer
            initial={
              drawer.payload ?? {
                name: '',
                amount: 0,
                frequency: 'monthly',
                next_payment_date: `${year}-${pad(month)}-05`,
                category_id: null,
              }
            }
            categories={categories}
            onSave={handleSaveSubscription}
            onClose={() => setDrawer(null)}
          />
        );
      case 'task':
        return (
          <TaskDrawer
            initial={drawer.payload ?? { title: '', status: 'todo', category: '', due_date: null }}
            onSave={handleSaveTask}
            onClose={() => setDrawer(null)}
          />
        );
      case 'account':
        return (
          <AccountDrawer
            initial={drawer.payload ?? { name: '', kind: '', initial_balance: 0 }}
            onSave={handleSaveAccount}
            onClose={() => setDrawer(null)}
          />
        );
      case 'category':
        return (
          <CategoryDrawer
            initial={drawer.payload ?? { name: '', parent_id: null }}
            categories={categories}
            onSave={handleSaveCategory}
            onClose={() => setDrawer(null)}
          />
        );
      default:
        return null;
    }
  };

  if (!onboardingComplete) {
    return (
      <div className="main">
        <div className="content">
          <OnboardingView
            hasAccounts={onboarding?.has_accounts ?? false}
            hasCategories={onboarding?.has_categories ?? false}
            onCreateAccount={async (input) => {
              try {
                await api.accounts.create(input);
                setOnboarding((prev) => (prev ? { ...prev, has_accounts: true } : prev));
                await refreshAccounts();
              } catch (err) {
                showError(err);
              }
            }}
            onCreateCategories={async (cats) => {
              try {
                for (const c of cats) {
                  try {
                    await api.categories.create(c);
                  } catch {
                    // ignore duplicates during onboarding
                  }
                }
                setOnboarding((prev) => (prev ? { ...prev, has_categories: true } : prev));
                await refreshCategories();
              } catch (err) {
                showError(err);
              }
            }}
            onFinish={() => {
              setOnboarding((prev) => (prev ? { ...prev, has_accounts: true, has_categories: true } : prev));
              refreshDashboard(year, month);
              refreshBudgets(year, month);
              refreshTransactions(year, month);
              refreshStatic();
            }}
            onSeed={
              import.meta.env.DEV
                ? async () => {
                    try {
                      await api.seedDemo();
                      await loadCore();
                    } catch (err) {
                      showError(err);
                    }
                  }
                : undefined
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="logo">
          <div className="logo-mark">L</div>
          <div>
            <div style={{ fontWeight: 700 }}>Life Finance</div>
            <div className="subvalue">Local-first cockpit</div>
          </div>
        </div>

        <nav className="nav">
          {[
            { id: 'dashboard', label: 'Dashboard' },
            { id: 'transactions', label: 'Transakcje' },
            { id: 'budget', label: 'Budżet' },
            { id: 'goals', label: 'Cele' },
            { id: 'subscriptions', label: 'Subskrypcje' },
            { id: 'tasks', label: 'Zadania' },
            { id: 'categories', label: 'Kategorie' },
            { id: 'accounts', label: 'Konta' },
          ].map((item) => (
            <button key={item.id} className={view === item.id ? 'active' : ''} onClick={() => setView(item.id as ViewName)}>
              <span className="badge">{item.label.slice(0, 2).toUpperCase()}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      <div className="main">
        <div className="topbar">
          <div className="toolbar">
            <div className="pill" style={{ gap: 6 }}>
              <select className="input" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                {months.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="number"
                className="input"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                style={{ width: 100 }}
              />
            </div>
            <input
              ref={searchRef}
              className="input"
              placeholder="Szukaj (/) w transakcjach"
              value={txFilters.search}
              onChange={(e) => handleTxFiltersChange({ search: e.target.value })}
            />
            <div style={{ position: 'relative' }}>
              <button className="btn" disabled={loading} onClick={() => setAddMenuOpen((v) => !v)}>
                + Dodaj
              </button>
              {addMenuOpen && (
                <div
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 44,
                    background: '#0f1724',
                    border: '1px solid var(--border)',
                    borderRadius: 12,
                    padding: 8,
                    minWidth: 200,
                    boxShadow: '0 20px 50px rgba(0,0,0,0.35)',
                    zIndex: 10,
                  }}
                >
                  {[
                    { id: 'transaction', label: 'Transakcja' },
                    { id: 'budget', label: 'Budżet' },
                    { id: 'goal', label: 'Cel' },
                    { id: 'subscription', label: 'Subskrypcja' },
                    { id: 'task', label: 'Zadanie' },
                  ].map((option) => (
                    <button
                      key={option.id}
                      className="nav-button"
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        background: 'transparent',
                        border: 'none',
                        padding: '10px 8px',
                        color: 'inherit',
                        cursor: 'pointer',
                      }}
                      onClick={() => {
                        setAddMenuOpen(false);
                        switch (option.id) {
                          case 'transaction':
                            setDrawer({
                              type: 'transaction',
                              payload: {
                                occurred_on: `${year}-${pad(month)}-01`,
                                description: '',
                                category_id: categories[0]?.id ?? 0,
                                account_id: accounts[0]?.id ?? 0,
                                amount: 0,
                              },
                            });
                            break;
                          case 'budget':
                            setDrawer({
                              type: 'budget',
                              payload: { category_id: categories[0]?.id ?? 0, month, year, planned_amount: 0 },
                            });
                            break;
                          case 'goal':
                            setDrawer({ type: 'goal', payload: { name: '', target_amount: 0, current_amount: 0, deadline: null } });
                            break;
                          case 'subscription':
                            setDrawer({
                              type: 'subscription',
                              payload: { name: '', amount: 0, frequency: 'monthly', next_payment_date: `${year}-${pad(month)}-05`, category_id: null },
                            });
                            break;
                          case 'task':
                            setDrawer({ type: 'task', payload: { title: '', status: 'todo', category: '', due_date: null } });
                            break;
                        }
                      }}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {banner && (
          <div className="pill" style={{ margin: '12px 20px', borderColor: 'rgba(255,107,107,0.5)', background: 'rgba(255,107,107,0.1)' }}>
            {banner}
          </div>
        )}

        <div className="content">{renderContent()}</div>
        {renderDrawer()}
      </div>
    </div>
  );
}

function DrawerShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="drawer">
      <header>
        <h3>{title}</h3>
        <button className="btn ghost" onClick={onClose}>
          Zamknij
        </button>
      </header>
      {children}
    </div>
  );
}

function TransactionDrawer({
  initial,
  accounts,
  categories,
  onSave,
  onClose,
}: {
  initial: TransactionInput;
  accounts: Account[];
  categories: Category[];
  onSave: (payload: TransactionInput) => Promise<void>;
  onClose: () => void;
}) {
  const [payload, setPayload] = useState<TransactionInput>(initial);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPayload((prev) => ({
      ...prev,
      category_id: prev.category_id || categories[0]?.id || 0,
      account_id: prev.account_id || accounts[0]?.id || 0,
    }));
  }, [categories, accounts]);

  const submit = async () => {
    setSaving(true);
    await onSave(payload);
    setSaving(false);
  };

  return (
    <DrawerShell title={payload.id ? 'Edytuj transakcję' : 'Nowa transakcja'} onClose={onClose}>
      <div className="field">
        <label>Data (YYYY-MM-DD)</label>
        <input className="input" value={payload.occurred_on} onChange={(e) => setPayload({ ...payload, occurred_on: e.target.value })} />
      </div>
      <div className="field">
        <label>Opis</label>
        <input className="input" value={payload.description} onChange={(e) => setPayload({ ...payload, description: e.target.value })} />
      </div>
      <div className="field">
        <label>Kategoria</label>
        <select className="input" value={payload.category_id} onChange={(e) => setPayload({ ...payload, category_id: Number(e.target.value) })}>
          <option value={0}>Wybierz kategorię</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label>Konto</label>
        <select className="input" value={payload.account_id} onChange={(e) => setPayload({ ...payload, account_id: Number(e.target.value) })}>
          <option value={0}>Wybierz konto</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label>Kwota (ujemna = wydatek)</label>
        <input
          className="input"
          type="number"
          value={payload.amount}
          onChange={(e) => setPayload({ ...payload, amount: Number(e.target.value) })}
        />
      </div>
      <button className="btn" disabled={saving} onClick={submit}>
        Zapisz
      </button>
    </DrawerShell>
  );
}

function BudgetDrawer({
  initial,
  categories,
  onSave,
  onClose,
}: {
  initial: BudgetInput;
  categories: Category[];
  onSave: (payload: BudgetInput) => Promise<void>;
  onClose: () => void;
}) {
  const [payload, setPayload] = useState<BudgetInput>(initial);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    await onSave(payload);
    setSaving(false);
  };

  return (
    <DrawerShell title="Plan budżetu" onClose={onClose}>
      <div className="field">
        <label>Kategoria</label>
        <select className="input" value={payload.category_id} onChange={(e) => setPayload({ ...payload, category_id: Number(e.target.value) })}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label>Planowana kwota</label>
        <input
          className="input"
          type="number"
          value={payload.planned_amount}
          onChange={(e) => setPayload({ ...payload, planned_amount: Number(e.target.value) })}
        />
      </div>
      <div className="field">
        <label>Rok</label>
        <input className="input" type="number" value={payload.year} onChange={(e) => setPayload({ ...payload, year: Number(e.target.value) })} />
      </div>
      <div className="field">
        <label>Miesiąc</label>
        <input
          className="input"
          type="number"
          value={payload.month}
          onChange={(e) => setPayload({ ...payload, month: Number(e.target.value) })}
        />
      </div>
      <button className="btn" disabled={saving} onClick={submit}>
        Zapisz plan
      </button>
    </DrawerShell>
  );
}

function GoalDrawer({
  initial,
  onSave,
  onClose,
}: {
  initial: GoalInput;
  onSave: (payload: GoalInput) => Promise<void>;
  onClose: () => void;
}) {
  const [payload, setPayload] = useState<GoalInput>(initial);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    await onSave(payload);
    setSaving(false);
  };

  return (
    <DrawerShell title={payload.id ? 'Edytuj cel' : 'Nowy cel'} onClose={onClose}>
      <div className="field">
        <label>Nazwa</label>
        <input className="input" value={payload.name} onChange={(e) => setPayload({ ...payload, name: e.target.value })} />
      </div>
      <div className="field">
        <label>Target</label>
        <input
          className="input"
          type="number"
          value={payload.target_amount}
          onChange={(e) => setPayload({ ...payload, target_amount: Number(e.target.value) })}
        />
      </div>
      <div className="field">
        <label>Stan bieżący</label>
        <input
          className="input"
          type="number"
          value={payload.current_amount}
          onChange={(e) => setPayload({ ...payload, current_amount: Number(e.target.value) })}
        />
      </div>
      <div className="field">
        <label>Deadline (opcjonalnie)</label>
        <input className="input" value={payload.deadline ?? ''} onChange={(e) => setPayload({ ...payload, deadline: e.target.value || null })} />
      </div>
      <button className="btn" disabled={saving} onClick={submit}>
        Zapisz
      </button>
    </DrawerShell>
  );
}

function SubscriptionDrawer({
  initial,
  categories,
  onSave,
  onClose,
}: {
  initial: SubscriptionInput;
  categories: Category[];
  onSave: (payload: SubscriptionInput) => Promise<void>;
  onClose: () => void;
}) {
  const [payload, setPayload] = useState<SubscriptionInput>(initial);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    await onSave(payload);
    setSaving(false);
  };

  return (
    <DrawerShell title={payload.id ? 'Edytuj subskrypcję' : 'Nowa subskrypcja'} onClose={onClose}>
      <div className="field">
        <label>Nazwa</label>
        <input className="input" value={payload.name} onChange={(e) => setPayload({ ...payload, name: e.target.value })} />
      </div>
      <div className="field">
        <label>Kwota</label>
        <input
          className="input"
          type="number"
          value={payload.amount}
          onChange={(e) => setPayload({ ...payload, amount: Number(e.target.value) })}
        />
      </div>
      <div className="field">
        <label>Częstotliwość</label>
        <select className="input" value={payload.frequency} onChange={(e) => setPayload({ ...payload, frequency: e.target.value })}>
          <option value="monthly">Miesięczna</option>
          <option value="yearly">Roczna</option>
        </select>
      </div>
      <div className="field">
        <label>Następna płatność</label>
        <input
          className="input"
          value={payload.next_payment_date}
          onChange={(e) => setPayload({ ...payload, next_payment_date: e.target.value })}
        />
      </div>
      <div className="field">
        <label>Kategoria</label>
        <select
          className="input"
          value={payload.category_id ?? ''}
          onChange={(e) => setPayload({ ...payload, category_id: e.target.value === '' ? null : Number(e.target.value) })}
        >
          <option value="">Brak</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <button className="btn" disabled={saving} onClick={submit}>
        Zapisz
      </button>
    </DrawerShell>
  );
}

function TaskDrawer({
  initial,
  onSave,
  onClose,
}: {
  initial: TaskInput;
  onSave: (payload: TaskInput) => Promise<void>;
  onClose: () => void;
}) {
  const [payload, setPayload] = useState<TaskInput>(initial);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    await onSave(payload);
    setSaving(false);
  };

  return (
    <DrawerShell title={payload.id ? 'Edytuj zadanie' : 'Nowe zadanie'} onClose={onClose}>
      <div className="field">
        <label>Tytuł</label>
        <input className="input" value={payload.title} onChange={(e) => setPayload({ ...payload, title: e.target.value })} />
      </div>
      <div className="field">
        <label>Kategoria (tekst)</label>
        <input className="input" value={payload.category ?? ''} onChange={(e) => setPayload({ ...payload, category: e.target.value })} />
      </div>
      <div className="field">
        <label>Termin</label>
        <input className="input" value={payload.due_date ?? ''} onChange={(e) => setPayload({ ...payload, due_date: e.target.value || null })} />
      </div>
      <div className="field">
        <label>Status</label>
        <select className="input" value={payload.status} onChange={(e) => setPayload({ ...payload, status: e.target.value })}>
          <option value="todo">Do zrobienia</option>
          <option value="done">Zrobione</option>
          <option value="archived">Zarchiwizowane</option>
        </select>
      </div>
      <button className="btn" disabled={saving} onClick={submit}>
        Zapisz
      </button>
    </DrawerShell>
  );
}

function AccountDrawer({
  initial,
  onSave,
  onClose,
}: {
  initial: AccountInput & { id?: number };
  onSave: (payload: AccountInput, id?: number) => Promise<void>;
  onClose: () => void;
}) {
  const [payload, setPayload] = useState<AccountInput & { id?: number }>(initial);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    await onSave(
      {
        name: payload.name,
        kind: payload.kind,
        initial_balance: payload.initial_balance,
      },
      payload.id
    );
    setSaving(false);
  };

  return (
    <DrawerShell title={payload.id ? 'Edytuj konto' : 'Nowe konto'} onClose={onClose}>
      <div className="field">
        <label>Nazwa</label>
        <input className="input" value={payload.name} onChange={(e) => setPayload({ ...payload, name: e.target.value })} />
      </div>
      <div className="field">
        <label>Typ</label>
        <input className="input" value={payload.kind} onChange={(e) => setPayload({ ...payload, kind: e.target.value })} />
      </div>
      <div className="field">
        <label>Saldo początkowe</label>
        <input
          className="input"
          type="number"
          value={payload.initial_balance}
          onChange={(e) => setPayload({ ...payload, initial_balance: Number(e.target.value) })}
        />
      </div>
      <button className="btn" disabled={saving} onClick={submit}>
        Zapisz
      </button>
    </DrawerShell>
  );
}

function CategoryDrawer({
  initial,
  categories,
  onSave,
  onClose,
}: {
  initial: CategoryInput & { id?: number };
  categories: Category[];
  onSave: (payload: CategoryInput, id?: number) => Promise<void>;
  onClose: () => void;
}) {
  const [payload, setPayload] = useState<CategoryInput & { id?: number }>(initial);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    await onSave({ name: payload.name, parent_id: payload.parent_id }, payload.id);
    setSaving(false);
  };

  return (
    <DrawerShell title={payload.id ? 'Edytuj kategorię' : 'Nowa kategoria'} onClose={onClose}>
      <div className="field">
        <label>Nazwa</label>
        <input className="input" value={payload.name} onChange={(e) => setPayload({ ...payload, name: e.target.value })} />
      </div>
      <div className="field">
        <label>Nadrzędna (opcjonalnie)</label>
        <select
          className="input"
          value={payload.parent_id ?? ''}
          onChange={(e) => setPayload({ ...payload, parent_id: e.target.value === '' ? null : Number(e.target.value) })}
        >
          <option value="">brak</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <button className="btn" disabled={saving} onClick={submit}>
        Zapisz
      </button>
    </DrawerShell>
  );
}
