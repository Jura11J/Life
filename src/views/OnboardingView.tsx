import { useState } from 'react';
import { AccountInput, CategoryInput } from '../types';

interface Props {
  onCreateAccount: (input: AccountInput) => Promise<void>;
  onCreateCategories: (categories: CategoryInput[]) => Promise<void>;
  hasAccounts: boolean;
  hasCategories: boolean;
  onFinish: () => void;
  onSeed?: () => Promise<void>;
}

const defaults = ['Przychody', 'Jedzenie', 'Mieszkanie', 'Transport', 'Rozrywka', 'Zdrowie', 'Subskrypcje', 'Oszczednosci'];

export function OnboardingView({ onCreateAccount, onCreateCategories, hasAccounts, hasCategories, onFinish, onSeed }: Props) {
  const [account, setAccount] = useState<AccountInput>({ name: 'mBank', kind: 'bank', initial_balance: 0 });
  const [busy, setBusy] = useState(false);

  const createDefaults = async () => {
    setBusy(true);
    await onCreateCategories(defaults.map((name) => ({ name, parent_id: null })));
    setBusy(false);
  };

  const addAccount = async () => {
    setBusy(true);
    await onCreateAccount(account);
    setBusy(false);
  };

  return (
    <div className="card" style={{ maxWidth: 720, margin: '60px auto' }}>
      <h2>Start</h2>
      <p className="subvalue">Lokalna baza SQLite jest gotowa. Dodaj konto i kategorie.</p>

      <div className="grid" style={{ gridTemplateColumns: '1.2fr 1fr', gap: 18, marginTop: 12 }}>
        <div className="pill" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          <div className="flex-between">
            <div>
              <div style={{ fontWeight: 700 }}>Dodaj konto</div>
              <div className="subvalue">Nazwa, typ i saldo początkowe.</div>
            </div>
            <span className="badge">{hasAccounts ? 'Gotowe' : 'Brak'}</span>
          </div>
          <div className="field">
            <label>Nazwa</label>
            <input className="input" value={account.name} onChange={(e) => setAccount({ ...account, name: e.target.value })} />
          </div>
          <div className="field">
            <label>Typ</label>
            <input className="input" value={account.kind} onChange={(e) => setAccount({ ...account, kind: e.target.value })} />
          </div>
          <div className="field">
            <label>Saldo początkowe</label>
            <input
              className="input"
              type="number"
              value={account.initial_balance}
              onChange={(e) => setAccount({ ...account, initial_balance: Number(e.target.value) })}
            />
          </div>
          <button className="btn" disabled={busy} onClick={addAccount}>
            Zapisz konto
          </button>
        </div>

        <div className="pill" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          <div className="flex-between">
            <div>
              <div style={{ fontWeight: 700 }}>Dodaj kategorie</div>
              <div className="subvalue">Bazowy pakiet z opisu.</div>
            </div>
            <span className="badge">{hasCategories ? 'Gotowe' : 'Brak'}</span>
          </div>
          <div className="chips">
            {defaults.map((c) => (
              <span key={c} className="chip">
                {c}
              </span>
            ))}
          </div>
          <button className="btn secondary" disabled={busy} onClick={createDefaults}>
            Dodaj podstawowe kategorie
          </button>
          {onSeed && (
            <button className="btn ghost" disabled={busy} onClick={onSeed}>
              Seeduj przykładowe dane (dev)
            </button>
          )}
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        <button className="btn" disabled={!hasAccounts || !hasCategories} onClick={onFinish}>
          Przejdź do dashboardu
        </button>
      </div>
    </div>
  );
}
