import { SubscriptionRow } from '../types';
import { formatMoney } from '../lib/format';

interface Props {
  subscriptions: SubscriptionRow[];
  onAdd: () => void;
  onEdit: (sub: SubscriptionRow) => void;
}

export function SubscriptionsView({ subscriptions, onAdd, onEdit }: Props) {
  return (
    <div className="card">
      <header className="flex-between">
        <div>
          <div style={{ fontWeight: 700 }}>Subskrypcje</div>
          <div className="subvalue">Lista cyklicznych płatności z kosztem miesięcznym i rocznym.</div>
        </div>
        <button className="btn" onClick={onAdd}>
          + Subskrypcja
        </button>
      </header>

      {subscriptions.length === 0 ? (
        <div className="empty">Dodaj subskrypcję.</div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Nazwa</th>
              <th>Miesięcznie</th>
              <th>Rocznie</th>
              <th>Następna płatność</th>
              <th>Kategoria</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {subscriptions.map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td>{formatMoney(s.monthly_cost)}</td>
                <td>{formatMoney(s.yearly_cost)}</td>
                <td>{s.next_payment_date}</td>
                <td className="muted">{s.category || '—'}</td>
                <td>
                  <button className="btn ghost" onClick={() => onEdit(s)}>
                    Edytuj
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
