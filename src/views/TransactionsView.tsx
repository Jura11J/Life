import { Account, Category, TransactionList, TransactionView } from '../types';
import { formatMoney } from '../lib/format';

interface Props {
  data: TransactionList | null;
  categories: Category[];
  accounts: Account[];
  filters: { category_id?: number | null; account_id?: number | null };
  search: string;
  onFiltersChange: (filters: { category_id?: number | null; account_id?: number | null; search?: string }) => void;
  onAdd: () => void;
  onEdit: (row: TransactionView) => void;
}

export function TransactionsView({
  data,
  categories,
  accounts,
  filters,
  search,
  onFiltersChange,
  onAdd,
  onEdit,
}: Props) {
  const handleFilterChange = (key: 'category_id' | 'account_id', value: string) => {
    const parsed = value === '' ? null : Number(value);
    onFiltersChange({ ...filters, [key]: isNaN(parsed as number) ? null : parsed });
  };

  return (
    <div className="card">
      <header className="flex-between">
        <div>
          <div style={{ fontWeight: 700 }}>Transakcje</div>
          <div className="subvalue">Tabela filtrowana po miesiącu, kategorii, koncie i wyszukiwaniu.</div>
        </div>
        <button className="btn" onClick={onAdd}>
          + Transakcja
        </button>
      </header>

      <div className="filters">
        <select className="input" value={filters.category_id ?? ''} onChange={(e) => handleFilterChange('category_id', e.target.value)}>
          <option value="">Kategoria: wszystkie</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select className="input" value={filters.account_id ?? ''} onChange={(e) => handleFilterChange('account_id', e.target.value)}>
          <option value="">Konto: wszystkie</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <input
          className="input"
          placeholder="Szukaj w opisie"
          value={search}
          onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
        />
      </div>

      {!data || data.rows.length === 0 ? (
        <div className="empty">Brak transakcji dla wybranego filtra.</div>
      ) : (
        <>
          <table className="table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Opis</th>
                <th>Kategoria</th>
                <th>Konto</th>
                <th>Kwota</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.id} onClick={() => onEdit(row)} style={{ cursor: 'pointer' }}>
                  <td>{row.occurred_on}</td>
                  <td>{row.description}</td>
                  <td>
                    <span className="tag">{row.category}</span>
                  </td>
                  <td className="muted">{row.account}</td>
                  <td className={row.amount >= 0 ? 'positive' : 'negative'}>{formatMoney(row.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="table-footer">
            <span>Przychody: {formatMoney(data.totals.income)}</span>
            <span>Wydatki: {formatMoney(data.totals.expenses)}</span>
            <span>Wynik: {formatMoney(data.totals.net)}</span>
          </div>
        </>
      )}
    </div>
  );
}
