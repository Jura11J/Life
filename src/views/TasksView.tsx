import { TaskRow } from '../types';

interface Props {
  tasks: TaskRow[];
  onAdd: () => void;
  onToggle: (task: TaskRow) => void;
  onEdit: (task: TaskRow) => void;
}

export function TasksView({ tasks, onAdd, onToggle, onEdit }: Props) {
  return (
    <div className="card">
      <header className="flex-between">
        <div>
          <div style={{ fontWeight: 700 }}>Zadania</div>
          <div className="subvalue">Lekki to-do z kategorią i terminem.</div>
        </div>
        <button className="btn" onClick={onAdd}>
          + Zadanie
        </button>
      </header>

      {tasks.length === 0 ? (
        <div className="empty">Brak zadań.</div>
      ) : (
        <div className="grid" style={{ gap: 8 }}>
          {tasks.map((t) => (
            <div key={t.id} className="pill" style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={t.status === 'done'}
                  onChange={() => onToggle(t)}
                  style={{ width: 18, height: 18 }}
                />
                <div>
                  <div style={{ fontWeight: 600, textDecoration: t.status === 'done' ? 'line-through' : 'none' }}>
                    {t.title}
                  </div>
                  <div className="subvalue">
                    {t.category || 'bez kategorii'} {t.due_date ? `· termin ${t.due_date}` : ''}
                  </div>
                </div>
              </div>
              <button className="btn ghost" onClick={() => onEdit(t)}>
                Edytuj
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
