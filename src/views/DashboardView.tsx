import { DashboardData } from '../types';
import { formatMoney, formatNumber } from '../lib/format';

interface Props {
  data: DashboardData | null;
  monthLabel: string;
  onAddTransaction: () => void;
  onAddGoal: () => void;
  onAddSubscription: () => void;
}

export function DashboardView({ data, monthLabel, onAddTransaction, onAddGoal, onAddSubscription }: Props) {
  if (!data) {
    return <div className="empty">Ładuję dane dashboardu...</div>;
  }

  const topBudgets = data.budget.slice(0, 6);

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="grid cards">
        <div className="card">
          <header>
            <span>Saldo łączne</span>
            <span className="badge">wszystkie konta</span>
          </header>
          <div className="value">{formatMoney(data.total_balance)}</div>
          <div className="subvalue">Plan: lokalna baza SQLite, zero cache driftu</div>
        </div>
        <div className="card">
          <header>
            <span>Przychody — {monthLabel}</span>
            <button className="btn ghost" onClick={onAddTransaction}>
              + Transakcja
            </button>
          </header>
          <div className="value positive">{formatMoney(data.income)}</div>
          <div className="subvalue">w tym miesiącu</div>
        </div>
        <div className="card">
          <header>
            <span>Wydatki — {monthLabel}</span>
            <span className="badge muted">{formatNumber(Math.abs(data.expenses - data.income))} różnicy</span>
          </header>
          <div className="value negative">{formatMoney(data.expenses)}</div>
          <div className="subvalue">kwoty ujemne to wydatki</div>
        </div>
        <div className="card">
          <header>
            <span>Wynik miesiąca</span>
            <span className="badge">{data.net >= 0 ? 'OK' : 'Pod kreską'}</span>
          </header>
          <div className="value">{formatMoney(data.net)}</div>
          <div className="progress" style={{ marginTop: 8 }}>
            <span style={{ width: `${Math.min(100, Math.abs(data.net) / Math.max(1, data.income) * 100)}%` }} />
          </div>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '2fr 1.2fr', gap: 16 }}>
        <div className="card">
          <header>
            <span>Budżet {monthLabel}</span>
            <span className="badge">Plan vs rzeczywistość</span>
          </header>
          {topBudgets.length === 0 ? (
            <div className="empty">Brak budżetów na ten miesiąc.</div>
          ) : (
            <div className="grid" style={{ gap: 10 }}>
              {topBudgets.map((b) => {
                const pct = b.planned === 0 ? 0 : Math.min(120, (b.spent / b.planned) * 100);
                return (
                  <div
                    key={b.category_id}
                    className="pill"
                    style={{
                      justifyContent: 'space-between',
                      borderColor: b.over_budget ? 'rgba(255, 107, 107, 0.4)' : undefined,
                      background: 'rgba(255,255,255,0.03)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700 }}>{b.category}</div>
                      <div className="subvalue">
                        {formatMoney(b.spent)} / {formatMoney(b.planned)}
                      </div>
                    </div>
                    <div style={{ minWidth: 160 }}>
                      <div className="progress" style={{ marginBottom: 4 }}>
                        <span style={{ width: `${pct}%`, background: b.over_budget ? '#ff6b6b' : undefined }} />
                      </div>
                      <div className="subvalue">{formatMoney(b.remaining)} do wykorzystania</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card">
          <header>
            <span>Cele</span>
            <button className="btn ghost" onClick={onAddGoal}>
              + Cel
            </button>
          </header>
          {data.goals.length === 0 ? (
            <div className="empty">Dodaj cel oszczędnościowy.</div>
          ) : (
            <div className="grid" style={{ gap: 10 }}>
              {data.goals.map((g) => {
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
                      <span className="badge">{formatNumber(pct, 0)}%</span>
                    </div>
                    <div className="progress" style={{ marginTop: 6 }}>
                      <span style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1.6fr 1fr 1.2fr', gap: 16 }}>
        <div className="card">
          <header>
            <span>Trend przychody vs wydatki</span>
            <span className="badge">ostatnie miesiące</span>
          </header>
          {data.trend.length === 0 ? (
            <div className="empty">Brak danych do wykresu.</div>
          ) : (
            <div className="chart">
              {data.trend.map((p) => (
                <div key={p.label} style={{ textAlign: 'center' }}>
                  <div className="bar" style={{ height: Math.max(8, p.income / 80) }} />
                  <div className="bar expense" style={{ height: Math.max(6, p.expenses / 80), marginTop: 4 }} />
                  <div className="subvalue">{p.label}</div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="card">
          <header>
            <span>Subskrypcje — najbliższe 14 dni</span>
            <button className="btn ghost" onClick={onAddSubscription}>
              + Subskrypcja
            </button>
          </header>
          {data.subscriptions.length === 0 ? (
            <div className="empty">Brak nadchodzących płatności.</div>
          ) : (
            <div className="grid" style={{ gap: 8 }}>
              {data.subscriptions.map((s) => (
                <div key={s.id} className="pill" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{s.name}</div>
                    <div className="subvalue">
                      {s.next_payment_date} · {s.frequency}
                    </div>
                  </div>
                  <div className="value" style={{ fontSize: 16 }}>
                    {formatMoney(s.amount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="card">
          <header>
            <span>Wydatki wg kategorii</span>
            <span className="badge">{monthLabel}</span>
          </header>
          {data.category_spend.length === 0 ? (
            <div className="empty">Brak wydatków w tym miesiącu.</div>
          ) : (
            <div className="grid" style={{ gap: 8 }}>
              {data.category_spend.map((c) => (
                <div key={c.category} className="pill" style={{ justifyContent: 'space-between' }}>
                  <span>{c.category}</span>
                  <span className="value" style={{ fontSize: 16 }}>
                    {formatMoney(c.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <header>
          <span>Trend salda (dni)</span>
          <span className="badge">{monthLabel}</span>
        </header>
        {data.balance_trend.length === 0 ? (
          <div className="empty">Brak danych.</div>
        ) : (
          <div className="chart" style={{ gap: 4, gridAutoFlow: 'column dense' }}>
            {data.balance_trend.map((p) => (
              <div key={p.date} style={{ textAlign: 'center' }}>
                <div className="bar" style={{ height: Math.max(6, p.balance / 120), background: '#61b2ff' }} />
                <div className="subvalue" style={{ fontSize: 10 }}>{p.date.slice(-2)}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
