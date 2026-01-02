use crate::db::{DbError, DbState};
use rusqlite::{params, Transaction};

fn id_for_name(tx: &Transaction, table: &str, name: &str) -> Result<i64, DbError> {
  let query = format!("SELECT id FROM {table} WHERE name = ?1");
  tx.query_row(&query, params![name], |row| row.get(0))
    .map_err(DbError::from)
}

pub fn seed_example_data(state: &DbState) -> Result<(), DbError> {
  let mut conn = state.connection()?;
  let tx = conn.transaction()?;

  tx.execute("DELETE FROM transactions", [])?;
  tx.execute("DELETE FROM budgets", [])?;
  tx.execute("DELETE FROM subscriptions", [])?;
  tx.execute("DELETE FROM goals", [])?;
  tx.execute("DELETE FROM tasks", [])?;
  tx.execute("DELETE FROM accounts", [])?;
  tx.execute("DELETE FROM categories", [])?;

  let categories = vec![
    "Przychody",
    "Jedzenie",
    "Mieszkanie",
    "Transport",
    "Rozrywka",
    "Zdrowie",
    "Subskrypcje",
    "Oszczednosci",
  ];

  for name in &categories {
    tx.execute("INSERT INTO categories (name) VALUES (?1)", params![name])?;
  }

  let accounts = vec![("mBank", "bank", 5200.0), ("Gotowka", "cash", 600.0)];
  for (name, kind, balance) in &accounts {
    tx.execute(
      "INSERT INTO accounts (name, kind, initial_balance) VALUES (?1, ?2, ?3)",
      params![name, kind, balance],
    )?;
  }

  let income_cat = id_for_name(&tx, "categories", "Przychody")?;
  let food_cat = id_for_name(&tx, "categories", "Jedzenie")?;
  let home_cat = id_for_name(&tx, "categories", "Mieszkanie")?;
  let transport_cat = id_for_name(&tx, "categories", "Transport")?;
  let fun_cat = id_for_name(&tx, "categories", "Rozrywka")?;
  let health_cat = id_for_name(&tx, "categories", "Zdrowie")?;
  let subs_cat = id_for_name(&tx, "categories", "Subskrypcje")?;
  let savings_cat = id_for_name(&tx, "categories", "Oszczednosci")?;

  let bank_account = id_for_name(&tx, "accounts", "mBank")?;
  let cash_account = id_for_name(&tx, "accounts", "Gotowka")?;

  let transactions = vec![
    ("2026-01-02", "Wynagrodzenie", income_cat, bank_account, 9800.0),
    ("2026-01-03", "Biedronka", food_cat, bank_account, -230.5),
    ("2026-01-05", "Paliwo", transport_cat, bank_account, -180.0),
    ("2026-01-07", "Czynsz", home_cat, bank_account, -2400.0),
    ("2026-01-10", "Kino", fun_cat, cash_account, -120.0),
    ("2026-01-12", "Wizyta lekarska", health_cat, bank_account, -250.0),
    ("2026-01-15", "Spotify", subs_cat, bank_account, -19.99),
    ("2026-01-18", "Odlozone oszczednosci", savings_cat, bank_account, -500.0),
    ("2026-01-19", "Biedronka weekend", food_cat, cash_account, -160.0),
    ("2026-01-21", "Bilet PKP", transport_cat, bank_account, -80.0),
    ("2026-01-25", "Freelance", income_cat, bank_account, 1200.0),
  ];

  for (date, desc, category_id, account_id, amount) in transactions {
    tx.execute(
      "
      INSERT INTO transactions (occurred_on, description, category_id, account_id, amount)
      VALUES (?1, ?2, ?3, ?4, ?5)
      ",
      params![date, desc, category_id, account_id, amount],
    )?;
  }

  let budgets = vec![
    (2026, 1, food_cat, 1200.0),
    (2026, 1, home_cat, 2400.0),
    (2026, 1, transport_cat, 600.0),
    (2026, 1, fun_cat, 400.0),
    (2026, 1, health_cat, 500.0),
    (2026, 1, subs_cat, 150.0),
  ];

  for (year, month, category_id, planned) in budgets {
    tx.execute(
      "
      INSERT INTO budgets (year, month, category_id, planned_amount)
      VALUES (?1, ?2, ?3, ?4)
      ",
      params![year, month, category_id, planned],
    )?;
  }

  let goals = vec![
    ("Poduszka finansowa", 20000.0, 12000.0, Some("2026-12-31")),
    ("Nowy rower", 4000.0, 800.0, Some("2026-05-31")),
  ];
  for (name, target, current, deadline) in goals {
    tx.execute(
      "
      INSERT INTO goals (name, target_amount, current_amount, deadline)
      VALUES (?1, ?2, ?3, ?4)
      ",
      params![name, target, current, deadline],
    )?;
  }

  let subscriptions = vec![
    ("Spotify", 19.99, "monthly", "2026-01-20", subs_cat),
    ("Netflix", 29.0, "monthly", "2026-01-25", subs_cat),
  ];
  for (name, amount, freq, next_date, category_id) in subscriptions {
    tx.execute(
      "
      INSERT INTO subscriptions (name, amount, frequency, next_payment_date, category_id)
      VALUES (?1, ?2, ?3, ?4, ?5)
      ",
      params![name, amount, freq, next_date, category_id],
    )?;
  }

  let tasks = vec![
    ("Przejrzyj budzet", Some("finanse".to_string()), Some("2026-01-05"), "todo"),
    ("Skanuj paragony", Some("organizacja".to_string()), Some("2026-01-15"), "todo"),
    ("Zamknij miesiac", Some("finanse".to_string()), Some("2026-01-31"), "todo"),
  ];
  for (title, category, due_date, status) in tasks {
    tx.execute(
      "
      INSERT INTO tasks (title, category, due_date, status)
      VALUES (?1, ?2, ?3, ?4)
      ",
      params![title, category, due_date, status],
    )?;
  }

  tx.commit()?;
  Ok(())
}
