import { BudgetRow, Category } from '../types';
import { formatMoney, formatNumber } from '../lib/format';

interface Props {
  budgets: BudgetRow[];
  categories: Category[];
  onEdit: (categoryId: number, planned?: number) => void;
  onAdd: () => void;
}

export function BudgetView({ budgets, categories, onEdit, onAdd }: Props) {
  const hasBudgets = budgets.length > 0;

  return (
    <div className="card">
      <header className="flex-between">
        <div>
          <div style={{ fontWeight: 700 }}>Budżet miesięczny</div>
          <div className="subvalue">Plan na kategorię, zestawiony z realnymi wydatkami.</div>
        </div>
        <button className="btn" onClick={onAdd}>
          + Budżet
        </button>
      </header>

      {!hasBudgets ? (
        <div className="empty">Dodaj plan dla pierwszej kategorii.</div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Kategoria</th>
              <th>Plan</th>
              <th>Wydane</th>
              <th>Zostało</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {budgets.map((b) => {
              const pct = b.planned === 0 ? 0 : Math.min(120, (b.spent / b.planned) * 100);
              return (
                <tr key={b.category_id}>
                  <td>{b.category}</td>
                  <td>{formatMoney(b.planned)}</td>
                  <td>{formatMoney(b.spent)}</td>
                  <td className={b.remaining < 0 ? 'negative' : ''}>{formatMoney(b.remaining)}</td>
                  <td>
                    <div className="progress">
                      <span style={{ width: `${pct}%`, background: b.over_budget ? '#ff6b6b' : undefined }} />
                    </div>
                  </td>
                  <td>
                    <button className="btn ghost" onClick={() => onEdit(b.category_id, b.planned)}>
                      Edytuj
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <div className="section-title">
        <span className="badge">Kategorie</span>
        <span className="subvalue">Upewnij się, że masz plan na kluczowe kategorie.</span>
      </div>
      <div className="chips">
        {categories.map((c) => (
          <button key={c.id} className="chip" onClick={() => onEdit(c.id, 0)}>
            {c.name}
          </button>
        ))}
      </div>
    </div>
  );
}
