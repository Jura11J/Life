import { Account } from '../types';
import { formatMoney } from '../lib/format';

interface Props {
  accounts: Account[];
  onAdd: () => void;
  onEdit: (account: Account) => void;
}

export function AccountsView({ accounts, onAdd, onEdit }: Props) {
  return (
    <div className="card">
      <header className="flex-between">
        <div>
          <div style={{ fontWeight: 700 }}>Konta</div>
          <div className="subvalue">Saldo liczone jako initial + transakcje.</div>
        </div>
        <button className="btn" onClick={onAdd}>
          + Konto
        </button>
      </header>

      {accounts.length === 0 ? (
        <div className="empty">Dodaj pierwsze konto.</div>
      ) : (
        <div className="grid cards">
          {accounts.map((a) => (
            <div key={a.id} className="card">
              <header>
                <span>{a.name}</span>
                <span className="badge">{a.kind}</span>
              </header>
              <div className="value">{formatMoney(a.balance)}</div>
              <div className="subvalue">Saldo początkowe: {formatMoney(a.initial_balance)}</div>
              <div style={{ marginTop: 8 }}>
                <button className="btn ghost" onClick={() => onEdit(a)}>
                  Edytuj
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
