#![allow(clippy::too_many_arguments)]

mod db;
mod models;
mod seed;

use crate::db::{DbError, DbState};
use crate::models::*;
use crate::seed::seed_example_data;
use chrono::{Duration, NaiveDate};
use rusqlite::{params, Connection};
use tauri::{Manager, State};

type CmdResult<T> = Result<T, String>;

#[derive(serde::Serialize)]
struct OnboardingState {
  has_accounts: bool,
  has_categories: bool,
}

fn map_err<E: Into<DbError>>(err: E) -> String {
  err.into().to_string()
}

fn month_bounds(year: i32, month: i32) -> Result<(NaiveDate, NaiveDate), DbError> {
  if !(1..=12).contains(&month) {
    return Err(DbError::Validation("Month must be between 1 and 12".into()));
  }

  let start =
    NaiveDate::from_ymd_opt(year, month as u32, 1).ok_or_else(|| DbError::Validation("Invalid date".into()))?;

  let end = if month == 12 {
    NaiveDate::from_ymd_opt(year + 1, 1, 1).unwrap() - Duration::days(1)
  } else {
    NaiveDate::from_ymd_opt(year, month as u32 + 1, 1).unwrap() - Duration::days(1)
  };

  Ok((start, end))
}

fn validate_date(date: &str) -> Result<(), DbError> {
  NaiveDate::parse_from_str(date, "%Y-%m-%d")
    .map(|_| ())
    .map_err(|_| DbError::Validation(format!("Invalid date: {date}")))
}

fn ensure_exists(conn: &Connection, table: &str, id: i64, label: &str) -> Result<(), DbError> {
  let query = format!("SELECT EXISTS(SELECT 1 FROM {table} WHERE id = ?1)");
  let exists: i64 = conn.query_row(&query, params![id], |row| row.get(0))?;
  if exists == 0 {
    return Err(DbError::Validation(format!("{label} not found")));
  }
  Ok(())
}

fn fetch_transaction_view(conn: &Connection, id: i64) -> Result<TransactionView, DbError> {
  let row = conn.query_row(
    "
    SELECT t.id, t.occurred_on, t.description, t.amount,
           t.category_id, c.name, t.account_id, a.name
    FROM transactions t
    JOIN categories c ON c.id = t.category_id
    JOIN accounts a ON a.id = t.account_id
    WHERE t.id = ?1
    ",
    params![id],
    |row| {
      Ok(TransactionView {
        id: row.get(0)?,
        occurred_on: row.get(1)?,
        description: row.get(2)?,
        amount: row.get(3)?,
        category_id: row.get(4)?,
        category: row.get(5)?,
        account_id: row.get(6)?,
        account: row.get(7)?,
      })
    },
  )?;
  Ok(row)
}

fn fetch_budget_rows(conn: &Connection, year: i32, month: i32) -> Result<Vec<BudgetRow>, DbError> {
  let (start, end) = month_bounds(year, month)?;
  let mut stmt = conn.prepare(
    "
    SELECT c.id, c.name, b.planned_amount,
      COALESCE(SUM(CASE WHEN t.amount < 0 THEN -t.amount ELSE 0 END), 0) as spent
    FROM budgets b
    JOIN categories c ON c.id = b.category_id
    LEFT JOIN transactions t ON t.category_id = c.id
      AND t.occurred_on BETWEEN ?1 AND ?2
    WHERE b.year = ?3 AND b.month = ?4
    GROUP BY c.id, c.name, b.planned_amount
    ORDER BY c.name
    ",
  )?;

  let rows = stmt
    .query_map(
      params![start.to_string(), end.to_string(), year, month],
      |row| {
        let planned: f64 = row.get(2)?;
        let spent: f64 = row.get(3)?;
        let remaining = planned - spent;
        Ok(BudgetRow {
          category_id: row.get(0)?,
          category: row.get(1)?,
          planned,
          spent,
          remaining,
          over_budget: remaining < 0.0,
        })
      },
    )?
    .collect::<Result<Vec<_>, _>>()?;

  Ok(rows)
}

fn fetch_goal_rows(conn: &Connection) -> Result<Vec<GoalRow>, DbError> {
  let mut stmt = conn.prepare(
    "
    SELECT id, name, target_amount, current_amount, deadline
    FROM goals
    ORDER BY deadline IS NULL, deadline ASC, id ASC
    ",
  )?;

  let rows = stmt
    .query_map([], |row| {
      Ok(GoalRow {
        id: row.get(0)?,
        name: row.get(1)?,
        target_amount: row.get(2)?,
        current_amount: row.get(3)?,
        deadline: row.get(4)?,
      })
    })?
    .collect::<Result<Vec<_>, _>>()?;

  Ok(rows)
}

fn fetch_subscription_rows(conn: &Connection) -> Result<Vec<SubscriptionRow>, DbError> {
  let mut stmt = conn.prepare(
    "
    SELECT s.id, s.name, s.amount, s.frequency, s.next_payment_date, s.category_id, c.name
    FROM subscriptions s
    LEFT JOIN categories c ON c.id = s.category_id
    ORDER BY s.next_payment_date ASC
    ",
  )?;

  let rows = stmt
    .query_map([], |row| {
      let amount: f64 = row.get(2)?;
      let frequency: String = row.get(3)?;
      let monthly_cost = match frequency.as_str() {
        "yearly" => amount / 12.0,
        _ => amount,
      };
      let yearly_cost = match frequency.as_str() {
        "yearly" => amount,
        _ => amount * 12.0,
      };

      Ok(SubscriptionRow {
        id: row.get(0)?,
        name: row.get(1)?,
        amount,
        frequency,
        next_payment_date: row.get(4)?,
        category_id: row.get(5)?,
        category: row.get(6)?,
        monthly_cost,
        yearly_cost,
      })
    })?
    .collect::<Result<Vec<_>, _>>()?;

  Ok(rows)
}

fn fetch_upcoming_subscriptions(
  conn: &Connection,
  start: NaiveDate,
  end: NaiveDate,
) -> Result<Vec<SubscriptionRow>, DbError> {
  let mut stmt = conn.prepare(
    "
    SELECT s.id, s.name, s.amount, s.frequency, s.next_payment_date, s.category_id, c.name
    FROM subscriptions s
    LEFT JOIN categories c ON c.id = s.category_id
    WHERE date(s.next_payment_date) BETWEEN ?1 AND ?2
    ORDER BY s.next_payment_date ASC
    LIMIT 8
    ",
  )?;

  let rows = stmt
    .query_map(params![start.to_string(), end.to_string()], |row| {
      let amount: f64 = row.get(2)?;
      let frequency: String = row.get(3)?;
      let monthly_cost = match frequency.as_str() {
        "yearly" => amount / 12.0,
        _ => amount,
      };
      let yearly_cost = match frequency.as_str() {
        "yearly" => amount,
        _ => amount * 12.0,
      };

      Ok(SubscriptionRow {
        id: row.get(0)?,
        name: row.get(1)?,
        amount,
        frequency,
        next_payment_date: row.get(4)?,
        category_id: row.get(5)?,
        category: row.get(6)?,
        monthly_cost,
        yearly_cost,
      })
    })?
    .collect::<Result<Vec<_>, _>>()?;

  Ok(rows)
}

fn fetch_task_rows(conn: &Connection) -> Result<Vec<TaskRow>, DbError> {
  let mut stmt = conn.prepare(
    "
    SELECT id, title, category, due_date, status
    FROM tasks
    ORDER BY status ASC, due_date IS NULL, due_date ASC
    ",
  )?;

  let rows = stmt
    .query_map([], |row| {
      Ok(TaskRow {
        id: row.get(0)?,
        title: row.get(1)?,
        category: row.get(2)?,
        due_date: row.get(3)?,
        status: row.get(4)?,
      })
    })?
    .collect::<Result<Vec<_>, _>>()?;

  Ok(rows)
}

#[tauri::command]
fn onboarding_state(state: State<DbState>) -> CmdResult<OnboardingState> {
  let conn = state.connection().map_err(map_err)?;
  let has_accounts: bool = conn
    .query_row("SELECT COUNT(1) > 0 FROM accounts", [], |row| row.get(0))
    .map_err(map_err)?;
  let has_categories: bool = conn
    .query_row("SELECT COUNT(1) > 0 FROM categories", [], |row| row.get(0))
    .map_err(map_err)?;

  Ok(OnboardingState {
    has_accounts,
    has_categories,
  })
}

#[tauri::command]
fn seed_dev_data(state: State<DbState>) -> CmdResult<()> {
  if !cfg!(debug_assertions) {
    return Err("Seeding dostępne tylko w trybie developerskim".into());
  }
  seed_example_data(&state).map_err(map_err)
}

#[tauri::command]
fn list_accounts(state: State<DbState>) -> CmdResult<Vec<Account>> {
  let conn = state.connection().map_err(map_err)?;
  let mut stmt = conn
    .prepare(
      "
    SELECT a.id, a.name, a.kind, a.initial_balance,
      a.initial_balance + COALESCE(SUM(t.amount), 0) as balance
    FROM accounts a
    LEFT JOIN transactions t ON t.account_id = a.id
    GROUP BY a.id, a.name, a.kind, a.initial_balance
    ORDER BY a.name
    ",
    )
    .map_err(map_err)?;

  let rows = stmt
    .query_map([], |row| {
      Ok(Account {
        id: row.get(0)?,
        name: row.get(1)?,
        kind: row.get(2)?,
        initial_balance: row.get(3)?,
        balance: row.get(4)?,
      })
    })
    .map_err(map_err)?
    .collect::<Result<Vec<_>, _>>()
    .map_err(map_err)?;

  Ok(rows)
}

#[tauri::command]
fn create_account(state: State<DbState>, input: AccountInput) -> CmdResult<Account> {
  if input.name.trim().is_empty() {
    return Err("Nazwa konta jest wymagana".into());
  }
  if input.kind.trim().is_empty() {
    return Err("Typ konta jest wymagany".into());
  }

  let conn = state.connection().map_err(map_err)?;
  conn
    .execute(
      "INSERT INTO accounts (name, kind, initial_balance) VALUES (?1, ?2, ?3)",
      params![input.name.trim(), input.kind.trim(), input.initial_balance],
    )
    .map_err(map_err)?;
  let id = conn.last_insert_rowid();

  list_accounts(state).map(|accounts| {
    accounts
      .into_iter()
      .find(|a| a.id == id)
      .unwrap_or(Account {
        id,
        name: input.name,
        kind: input.kind,
        initial_balance: input.initial_balance,
        balance: input.initial_balance,
      })
  })
}

#[tauri::command]
fn update_account(state: State<DbState>, id: i64, input: AccountInput) -> CmdResult<Account> {
  let conn = state.connection().map_err(map_err)?;
  ensure_exists(&conn, "accounts", id, "Konto").map_err(map_err)?;

  conn
    .execute(
      "
      UPDATE accounts
      SET name = ?1, kind = ?2, initial_balance = ?3
      WHERE id = ?4
      ",
      params![input.name.trim(), input.kind.trim(), input.initial_balance, id],
    )
    .map_err(map_err)?;

  list_accounts(state).map(|accounts| {
    accounts
      .into_iter()
      .find(|a| a.id == id)
      .unwrap_or(Account {
        id,
        name: input.name,
        kind: input.kind,
        initial_balance: input.initial_balance,
        balance: input.initial_balance,
      })
  })
}

#[tauri::command]
fn delete_account(state: State<DbState>, id: i64) -> CmdResult<()> {
  let conn = state.connection().map_err(map_err)?;
  let tx_count: i64 = conn
    .query_row("SELECT COUNT(1) FROM transactions WHERE account_id = ?1", params![id], |row| row.get(0))
    .map_err(map_err)?;

  if tx_count > 0 {
    return Err("Konto ma transakcje. Najpierw przenieś lub usuń transakcje.".into());
  }

  conn
    .execute("DELETE FROM accounts WHERE id = ?1", params![id])
    .map_err(map_err)?;

  Ok(())
}

#[tauri::command]
fn list_categories(state: State<DbState>) -> CmdResult<Vec<Category>> {
  let conn = state.connection().map_err(map_err)?;
  let mut stmt = conn
    .prepare("SELECT id, name, parent_id FROM categories ORDER BY name ASC")
    .map_err(map_err)?;

  let rows = stmt
    .query_map([], |row| {
      Ok(Category {
        id: row.get(0)?,
        name: row.get(1)?,
        parent_id: row.get(2)?,
      })
    })
    .map_err(map_err)?
    .collect::<Result<Vec<_>, _>>()
    .map_err(map_err)?;

  Ok(rows)
}

#[tauri::command]
fn create_category(state: State<DbState>, input: CategoryInput) -> CmdResult<Category> {
  if input.name.trim().is_empty() {
    return Err("Nazwa kategorii jest wymagana".into());
  }

  let conn = state.connection().map_err(map_err)?;
  if let Some(parent) = input.parent_id {
    ensure_exists(&conn, "categories", parent, "Kategoria nadrzędna").map_err(map_err)?;
  }

  conn
    .execute(
      "INSERT INTO categories (name, parent_id) VALUES (?1, ?2)",
      params![input.name.trim(), input.parent_id],
    )
    .map_err(map_err)?;

  let id = conn.last_insert_rowid();
  Ok(Category {
    id,
    name: input.name,
    parent_id: input.parent_id,
  })
}

#[tauri::command]
fn update_category(state: State<DbState>, id: i64, input: CategoryInput) -> CmdResult<Category> {
  let conn = state.connection().map_err(map_err)?;
  ensure_exists(&conn, "categories", id, "Kategoria").map_err(map_err)?;

  conn
    .execute(
      "
      UPDATE categories
      SET name = ?1, parent_id = ?2
      WHERE id = ?3
      ",
      params![input.name.trim(), input.parent_id, id],
    )
    .map_err(map_err)?;

  Ok(Category {
    id,
    name: input.name,
    parent_id: input.parent_id,
  })
}

#[tauri::command]
fn delete_category(state: State<DbState>, id: i64) -> CmdResult<()> {
  let conn = state.connection().map_err(map_err)?;
  let tx_count: i64 = conn
    .query_row("SELECT COUNT(1) FROM transactions WHERE category_id = ?1", params![id], |row| row.get(0))
    .map_err(map_err)?;
  if tx_count > 0 {
    return Err("Kategoria powiązana z transakcjami. Najpierw zmień kategorię w transakcjach.".into());
  }
  conn
    .execute("DELETE FROM categories WHERE id = ?1", params![id])
    .map_err(map_err)?;
  Ok(())
}

#[tauri::command]
fn save_transaction(state: State<DbState>, payload: TransactionInput) -> CmdResult<TransactionView> {
  if payload.amount == 0.0 {
    return Err("Kwota nie może być 0".into());
  }
  validate_date(&payload.occurred_on).map_err(map_err)?;

  let conn = state.connection().map_err(map_err)?;
  ensure_exists(&conn, "categories", payload.category_id, "Kategoria").map_err(map_err)?;
  ensure_exists(&conn, "accounts", payload.account_id, "Konto").map_err(map_err)?;

  if let Some(id) = payload.id {
    conn
      .execute(
        "
        UPDATE transactions
        SET occurred_on = ?1, description = ?2, category_id = ?3, account_id = ?4, amount = ?5
        WHERE id = ?6
        ",
        params![
          payload.occurred_on,
          payload.description,
          payload.category_id,
          payload.account_id,
          payload.amount,
          id
        ],
      )
      .map_err(map_err)?;
    fetch_transaction_view(&conn, id).map_err(map_err)
  } else {
    conn
      .execute(
        "
        INSERT INTO transactions (occurred_on, description, category_id, account_id, amount)
        VALUES (?1, ?2, ?3, ?4, ?5)
        ",
        params![
          payload.occurred_on,
          payload.description,
          payload.category_id,
          payload.account_id,
          payload.amount
        ],
      )
      .map_err(map_err)?;
    let id = conn.last_insert_rowid();
    fetch_transaction_view(&conn, id).map_err(map_err)
  }
}

#[tauri::command]
fn delete_transaction(state: State<DbState>, id: i64) -> CmdResult<()> {
  let conn = state.connection().map_err(map_err)?;
  conn
    .execute("DELETE FROM transactions WHERE id = ?1", params![id])
    .map_err(map_err)?;
  Ok(())
}

#[tauri::command]
fn list_transactions(
  state: State<DbState>,
  year: i32,
  month: i32,
  category_id: Option<i64>,
  account_id: Option<i64>,
  search: Option<String>,
) -> CmdResult<TransactionList> {
  let (start, end) = month_bounds(year, month).map_err(map_err)?;
  let conn = state.connection().map_err(map_err)?;

  let search_pattern = search.as_ref().map(|s| format!("%{}%", s.to_lowercase()));

  let mut rows_stmt = conn
    .prepare(
      "
      SELECT t.id, t.occurred_on, t.description, t.amount,
             c.id, c.name, a.id, a.name
      FROM transactions t
      JOIN categories c ON c.id = t.category_id
      JOIN accounts a ON a.id = t.account_id
      WHERE t.occurred_on BETWEEN ?1 AND ?2
        AND (?3 IS NULL OR t.category_id = ?3)
        AND (?4 IS NULL OR t.account_id = ?4)
        AND (?5 IS NULL OR LOWER(t.description) LIKE ?5)
      ORDER BY t.occurred_on DESC, t.id DESC
      ",
    )
    .map_err(map_err)?;

  let rows = rows_stmt
    .query_map(
      params![
        start.to_string(),
        end.to_string(),
        category_id,
        account_id,
        search_pattern
      ],
      |row| {
        Ok(TransactionView {
          id: row.get(0)?,
          occurred_on: row.get(1)?,
          description: row.get(2)?,
          amount: row.get(3)?,
          category_id: row.get(4)?,
          category: row.get(5)?,
          account_id: row.get(6)?,
          account: row.get(7)?,
        })
      },
    )
    .map_err(map_err)?
    .collect::<Result<Vec<_>, _>>()
    .map_err(map_err)?;

  let totals: TransactionTotals = conn
    .query_row(
      "
      SELECT
        COALESCE(SUM(CASE WHEN amount > 0 THEN amount END), 0) as income,
        COALESCE(SUM(CASE WHEN amount < 0 THEN -amount END), 0) as expenses
      FROM transactions
      WHERE occurred_on BETWEEN ?1 AND ?2
        AND (?3 IS NULL OR category_id = ?3)
        AND (?4 IS NULL OR account_id = ?4)
        AND (?5 IS NULL OR LOWER(description) LIKE ?5)
      ",
      params![
        start.to_string(),
        end.to_string(),
        category_id,
        account_id,
        search_pattern
      ],
      |row| {
        let income: f64 = row.get(0)?;
        let expenses: f64 = row.get(1)?;
        Ok(TransactionTotals {
          income,
          expenses,
          net: income - expenses,
        })
      },
    )
    .map_err(map_err)?;

  Ok(TransactionList { rows, totals })
}

#[tauri::command]
fn upsert_budget(state: State<DbState>, payload: BudgetInput) -> CmdResult<()> {
  let conn = state.connection().map_err(map_err)?;
  ensure_exists(&conn, "categories", payload.category_id, "Kategoria").map_err(map_err)?;
  conn
    .execute(
      "
      INSERT INTO budgets (year, month, category_id, planned_amount)
      VALUES (?1, ?2, ?3, ?4)
      ON CONFLICT(year, month, category_id)
      DO UPDATE SET planned_amount = excluded.planned_amount
      ",
      params![
        payload.year,
        payload.month,
        payload.category_id,
        payload.planned_amount
      ],
    )
    .map_err(map_err)?;
  Ok(())
}

#[tauri::command]
fn list_budgets(state: State<DbState>, year: i32, month: i32) -> CmdResult<Vec<BudgetRow>> {
  let conn = state.connection().map_err(map_err)?;
  fetch_budget_rows(&conn, year, month).map_err(map_err)
}

#[tauri::command]
fn save_goal(state: State<DbState>, payload: GoalInput) -> CmdResult<GoalRow> {
  if payload.target_amount <= 0.0 {
    return Err("Cel musi mieć dodatni target".into());
  }
  if let Some(ref date) = payload.deadline {
    validate_date(date).map_err(map_err)?;
  }

  let conn = state.connection().map_err(map_err)?;
  let id = if let Some(id) = payload.id {
    conn
      .execute(
        "
        UPDATE goals
        SET name = ?1, target_amount = ?2, current_amount = ?3, deadline = ?4
        WHERE id = ?5
        ",
        params![
          payload.name,
          payload.target_amount,
          payload.current_amount,
          payload.deadline,
          id
        ],
      )
      .map_err(map_err)?;
    id
  } else {
    conn
      .execute(
        "
        INSERT INTO goals (name, target_amount, current_amount, deadline)
        VALUES (?1, ?2, ?3, ?4)
        ",
        params![
          payload.name,
          payload.target_amount,
          payload.current_amount,
          payload.deadline
        ],
      )
      .map_err(map_err)?;
    conn.last_insert_rowid()
  };

  conn
    .query_row(
      "SELECT id, name, target_amount, current_amount, deadline FROM goals WHERE id = ?1",
      params![id],
      |row| {
        Ok(GoalRow {
          id: row.get(0)?,
          name: row.get(1)?,
          target_amount: row.get(2)?,
          current_amount: row.get(3)?,
          deadline: row.get(4)?,
        })
      },
    )
    .map_err(map_err)
}

#[tauri::command]
fn list_goals(state: State<DbState>) -> CmdResult<Vec<GoalRow>> {
  let conn = state.connection().map_err(map_err)?;
  fetch_goal_rows(&conn).map_err(map_err)
}

#[tauri::command]
fn delete_goal(state: State<DbState>, id: i64) -> CmdResult<()> {
  let conn = state.connection().map_err(map_err)?;
  conn
    .execute("DELETE FROM goals WHERE id = ?1", params![id])
    .map_err(map_err)?;
  Ok(())
}

#[tauri::command]
fn save_subscription(state: State<DbState>, payload: SubscriptionInput) -> CmdResult<SubscriptionRow> {
  if payload.amount <= 0.0 {
    return Err("Kwota subskrypcji musi być dodatnia".into());
  }
  validate_date(&payload.next_payment_date).map_err(map_err)?;
  if let Some(cat_id) = payload.category_id {
    let conn = state.connection().map_err(map_err)?;
    ensure_exists(&conn, "categories", cat_id, "Kategoria").map_err(map_err)?;
  }

  let conn = state.connection().map_err(map_err)?;
  let id = if let Some(id) = payload.id {
    conn
      .execute(
        "
        UPDATE subscriptions
        SET name = ?1, amount = ?2, frequency = ?3, next_payment_date = ?4, category_id = ?5
        WHERE id = ?6
        ",
        params![
          payload.name,
          payload.amount,
          payload.frequency,
          payload.next_payment_date,
          payload.category_id,
          id
        ],
      )
      .map_err(map_err)?;
    id
  } else {
    conn
      .execute(
        "
        INSERT INTO subscriptions (name, amount, frequency, next_payment_date, category_id)
        VALUES (?1, ?2, ?3, ?4, ?5)
        ",
        params![
          payload.name,
          payload.amount,
          payload.frequency,
          payload.next_payment_date,
          payload.category_id
        ],
      )
      .map_err(map_err)?;
    conn.last_insert_rowid()
  };

  let rows = fetch_subscription_rows(&conn).map_err(map_err)?;
  rows
    .into_iter()
    .find(|s| s.id == id)
    .ok_or_else(|| "Nie znaleziono subskrypcji".to_string())
}

#[tauri::command]
fn list_subscriptions(state: State<DbState>) -> CmdResult<Vec<SubscriptionRow>> {
  let conn = state.connection().map_err(map_err)?;
  fetch_subscription_rows(&conn).map_err(map_err)
}

#[tauri::command]
fn delete_subscription(state: State<DbState>, id: i64) -> CmdResult<()> {
  let conn = state.connection().map_err(map_err)?;
  conn
    .execute("DELETE FROM subscriptions WHERE id = ?1", params![id])
    .map_err(map_err)?;
  Ok(())
}

#[tauri::command]
fn save_task(state: State<DbState>, payload: TaskInput) -> CmdResult<TaskRow> {
  if payload.title.trim().is_empty() {
    return Err("Tytuł zadania jest wymagany".into());
  }
  if let Some(ref date) = payload.due_date {
    validate_date(date).map_err(map_err)?;
  }

  let conn = state.connection().map_err(map_err)?;
  let id = if let Some(id) = payload.id {
    conn
      .execute(
        "
        UPDATE tasks
        SET title = ?1, category = ?2, due_date = ?3, status = ?4
        WHERE id = ?5
        ",
        params![
          payload.title,
          payload.category,
          payload.due_date,
          payload.status,
          id
        ],
      )
      .map_err(map_err)?;
    id
  } else {
    conn
      .execute(
        "
        INSERT INTO tasks (title, category, due_date, status)
        VALUES (?1, ?2, ?3, ?4)
        ",
        params![payload.title, payload.category, payload.due_date, payload.status],
      )
      .map_err(map_err)?;
    conn.last_insert_rowid()
  };

  conn
    .query_row(
      "SELECT id, title, category, due_date, status FROM tasks WHERE id = ?1",
      params![id],
      |row| {
        Ok(TaskRow {
          id: row.get(0)?,
          title: row.get(1)?,
          category: row.get(2)?,
          due_date: row.get(3)?,
          status: row.get(4)?,
        })
      },
    )
    .map_err(map_err)
}

#[tauri::command]
fn list_tasks(state: State<DbState>) -> CmdResult<Vec<TaskRow>> {
  let conn = state.connection().map_err(map_err)?;
  fetch_task_rows(&conn).map_err(map_err)
}

#[tauri::command]
fn delete_task(state: State<DbState>, id: i64) -> CmdResult<()> {
  let conn = state.connection().map_err(map_err)?;
  conn
    .execute("DELETE FROM tasks WHERE id = ?1", params![id])
    .map_err(map_err)?;
  Ok(())
}

fn category_spend_for_month(conn: &Connection, year: i32, month: i32) -> Result<Vec<CategorySpend>, DbError> {
  let (start, end) = month_bounds(year, month)?;
  let mut stmt = conn.prepare(
    "
    SELECT c.name, COALESCE(SUM(CASE WHEN t.amount < 0 THEN -t.amount ELSE 0 END), 0) AS spent
    FROM categories c
    LEFT JOIN transactions t ON t.category_id = c.id AND t.occurred_on BETWEEN ?1 AND ?2
    GROUP BY c.id, c.name
    HAVING COALESCE(SUM(CASE WHEN t.amount < 0 THEN -t.amount ELSE 0 END), 0) > 0
    ORDER BY spent DESC
    ",
  )?;

  let rows = stmt
    .query_map(params![start.to_string(), end.to_string()], |row| {
      Ok(CategorySpend {
        category: row.get(0)?,
        amount: row.get(1)?,
      })
    })?
    .collect::<Result<Vec<_>, _>>()?;

  Ok(rows)
}

fn trend_points(conn: &Connection, months_back: i64) -> Result<Vec<TrendPoint>, DbError> {
  let mut stmt = conn.prepare(
    "
    SELECT strftime('%Y-%m', occurred_on) as ym,
      COALESCE(SUM(CASE WHEN amount > 0 THEN amount END), 0) as income,
      COALESCE(SUM(CASE WHEN amount < 0 THEN -amount END), 0) as expenses
    FROM transactions
    GROUP BY ym
    ORDER BY ym DESC
    LIMIT ?1
    ",
  )?;

  let mut points = stmt
    .query_map(params![months_back], |row| {
      let label: String = row.get(0)?;
      let income: f64 = row.get(1)?;
      let expenses: f64 = row.get(2)?;
      Ok(TrendPoint {
        label,
        income,
        expenses,
        net: income - expenses,
      })
    })?
    .collect::<Result<Vec<_>, _>>()?;

  points.reverse();
  Ok(points)
}

fn balance_trend_for_month(conn: &Connection, year: i32, month: i32) -> Result<Vec<BalancePoint>, DbError> {
  let (start, end) = month_bounds(year, month)?;
  let start_str = start.to_string();

  let opening_balance: f64 = conn
    .query_row(
      "
      SELECT COALESCE(SUM(initial_balance + IFNULL(acc_sum, 0)), 0) as total
      FROM (
        SELECT a.id, a.initial_balance,
          (SELECT SUM(amount) FROM transactions t WHERE t.account_id = a.id AND t.occurred_on < ?1) as acc_sum
        FROM accounts a
      ) balances
      ",
      params![start_str],
      |row| row.get(0),
    )
    .unwrap_or(0.0);

  let mut per_day = conn
    .prepare(
      "
      SELECT occurred_on, SUM(amount)
      FROM transactions
      WHERE occurred_on BETWEEN ?1 AND ?2
      GROUP BY occurred_on
      ",
    )?
    .query_map(params![start.to_string(), end.to_string()], |row| {
      let date: String = row.get(0)?;
      let amount: f64 = row.get(1)?;
      Ok((date, amount))
    })?
    .collect::<Result<Vec<(String, f64)>, _>>()?;

  per_day.sort_by_key(|(d, _)| d.clone());

  let mut day_totals = std::collections::HashMap::new();
  for (date, amount) in per_day {
    day_totals.insert(date, amount);
  }

  let mut cursor = start;
  let mut running = opening_balance;
  let mut points = Vec::new();

  while cursor <= end {
    if let Some(amount) = day_totals.get(&cursor.to_string()) {
      running += amount;
    }
    points.push(BalancePoint {
      date: cursor.to_string(),
      balance: running,
    });
    cursor += Duration::days(1);
  }

  Ok(points)
}

#[tauri::command]
fn get_dashboard(state: State<DbState>, year: i32, month: i32) -> CmdResult<DashboardData> {
  let conn = state.connection().map_err(map_err)?;
  let (start, end) = month_bounds(year, month).map_err(map_err)?;

  let totals: (f64, f64) = conn
    .query_row(
      "
      SELECT
        COALESCE(SUM(CASE WHEN amount > 0 THEN amount END), 0) as income,
        COALESCE(SUM(CASE WHEN amount < 0 THEN -amount END), 0) as expenses
      FROM transactions
      WHERE occurred_on BETWEEN ?1 AND ?2
      ",
      params![start.to_string(), end.to_string()],
      |row| Ok((row.get(0)?, row.get(1)?)),
    )
    .unwrap_or((0.0, 0.0));

  let total_balance: f64 = conn
    .query_row(
      "
      SELECT COALESCE(SUM(initial_balance + IFNULL(acc_sum, 0)), 0) as total
      FROM (
        SELECT a.id, a.initial_balance,
          (SELECT SUM(amount) FROM transactions t WHERE t.account_id = a.id) as acc_sum
        FROM accounts a
      ) balances
      ",
      [],
      |row| row.get(0),
    )
    .unwrap_or(0.0);

  let budget = fetch_budget_rows(&conn, year, month).map_err(map_err)?;
  let goals = fetch_goal_rows(&conn).map_err(map_err)?;
  let subscriptions =
    fetch_upcoming_subscriptions(&conn, start, start + Duration::days(14)).map_err(map_err)?;
  let category_spend = category_spend_for_month(&conn, year, month).map_err(map_err)?;
  let trend = trend_points(&conn, 6).map_err(map_err)?;
  let balance_trend = balance_trend_for_month(&conn, year, month).map_err(map_err)?;

  Ok(DashboardData {
    month,
    year,
    total_balance,
    income: totals.0,
    expenses: totals.1,
    net: totals.0 - totals.1,
    budget,
    goals,
    subscriptions,
    category_spend,
    trend,
    balance_trend,
  })
}

fn main() {
  tauri::Builder::default()
    .setup(|app| {
      let handle = app.handle();
      let db_state = DbState::init(&handle).map_err(|e| e.to_string())?;
      app.manage(db_state);
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![
      onboarding_state,
      seed_dev_data,
      list_accounts,
      create_account,
      update_account,
      delete_account,
      list_categories,
      create_category,
      update_category,
      delete_category,
      list_transactions,
      save_transaction,
      delete_transaction,
      upsert_budget,
      list_budgets,
      save_goal,
      list_goals,
      delete_goal,
      save_subscription,
      list_subscriptions,
      delete_subscription,
      save_task,
      list_tasks,
      delete_task,
      get_dashboard
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
