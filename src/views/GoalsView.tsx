import { GoalRow } from '../types';
import { formatMoney, formatNumber } from '../lib/format';

interface Props {
  goals: GoalRow[];
  onAdd: () => void;
  onEdit: (goal: GoalRow) => void;
}

export function GoalsView({ goals, onAdd, onEdit }: Props) {
  return (
    <div className="card">
      <header className="flex-between">
        <div>
          <div style={{ fontWeight: 700 }}>Cele</div>
          <div className="subvalue">Proste koperty oszczędnościowe.</div>
        </div>
        <button className="btn" onClick={onAdd}>
          + Cel
        </button>
      </header>

      {goals.length === 0 ? (
        <div className="empty">Dodaj pierwszy cel.</div>
      ) : (
        <div className="grid" style={{ gap: 12 }}>
          {goals.map((g) => {
            const pct = Math.min(100, (g.current_amount / g.target_amount) * 100);
            return (
              <div key={g.id} className="pill" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
                <div className="flex-between" style={{ width: '100%' }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>{g.name}</div>
                    <div className="subvalue">
                      {formatMoney(g.current_amount)} / {formatMoney(g.target_amount)} {g.deadline ? `· ${g.deadline}` : ''}
                    </div>
                  </div>
                  <button className="btn ghost" onClick={() => onEdit(g)}>
                    Edytuj
                  </button>
                </div>
                <div className="progress" style={{ marginTop: 6 }}>
                  <span style={{ width: `${pct}%` }} />
                </div>
                <div className="subvalue">{formatNumber(pct, 0)}% wykonania</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
