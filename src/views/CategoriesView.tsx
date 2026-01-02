import { Category } from '../types';

interface Props {
  categories: Category[];
  onAdd: () => void;
  onDelete: (id: number) => void;
}

export function CategoriesView({ categories, onAdd, onDelete }: Props) {
  return (
    <div className="card">
      <header className="flex-between">
        <div>
          <div style={{ fontWeight: 700 }}>Kategorie</div>
          <div className="subvalue">Kategorie napędzają budżet i transakcje.</div>
        </div>
        <button className="btn" onClick={onAdd}>
          + Kategoria
        </button>
      </header>

      {categories.length === 0 ? (
        <div className="empty">Brak kategorii. Dodaj podstawowe paczki.</div>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
          {categories.map((c) => (
            <div key={c.id} className="pill" style={{ justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontWeight: 600 }}>{c.name}</div>
                <div className="subvalue">{c.parent_id ? `parent: ${c.parent_id}` : 'root'}</div>
              </div>
              <button className="btn ghost" onClick={() => onDelete(c.id)}>
                Usuń
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
