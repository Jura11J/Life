use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Account {
  pub id: i64,
  pub name: String,
  pub kind: String,
  pub initial_balance: f64,
  pub balance: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct AccountInput {
  pub name: String,
  pub kind: String,
  pub initial_balance: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Category {
  pub id: i64,
  pub name: String,
  pub parent_id: Option<i64>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CategoryInput {
  pub name: String,
  pub parent_id: Option<i64>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct TransactionInput {
  pub id: Option<i64>,
  pub occurred_on: String,
  pub description: String,
  pub category_id: i64,
  pub account_id: i64,
  pub amount: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct TransactionView {
  pub id: i64,
  pub occurred_on: String,
  pub description: String,
  pub category: String,
  pub category_id: i64,
  pub account: String,
  pub account_id: i64,
  pub amount: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct TransactionTotals {
  pub income: f64,
  pub expenses: f64,
  pub net: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct TransactionList {
  pub rows: Vec<TransactionView>,
  pub totals: TransactionTotals,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct BudgetInput {
  pub category_id: i64,
  pub year: i32,
  pub month: i32,
  pub planned_amount: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct BudgetRow {
  pub category_id: i64,
  pub category: String,
  pub planned: f64,
  pub spent: f64,
  pub remaining: f64,
  pub over_budget: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct GoalInput {
  pub id: Option<i64>,
  pub name: String,
  pub target_amount: f64,
  pub current_amount: f64,
  pub deadline: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct GoalRow {
  pub id: i64,
  pub name: String,
  pub target_amount: f64,
  pub current_amount: f64,
  pub deadline: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SubscriptionInput {
  pub id: Option<i64>,
  pub name: String,
  pub amount: f64,
  pub frequency: String,
  pub next_payment_date: String,
  pub category_id: Option<i64>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SubscriptionRow {
  pub id: i64,
  pub name: String,
  pub amount: f64,
  pub frequency: String,
  pub next_payment_date: String,
  pub category_id: Option<i64>,
  pub category: Option<String>,
  pub monthly_cost: f64,
  pub yearly_cost: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct TaskInput {
  pub id: Option<i64>,
  pub title: String,
  pub category: Option<String>,
  pub due_date: Option<String>,
  pub status: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct TaskRow {
  pub id: i64,
  pub title: String,
  pub category: Option<String>,
  pub due_date: Option<String>,
  pub status: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CategorySpend {
  pub category: String,
  pub amount: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct TrendPoint {
  pub label: String,
  pub income: f64,
  pub expenses: f64,
  pub net: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct BalancePoint {
  pub date: String,
  pub balance: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct DashboardData {
  pub month: i32,
  pub year: i32,
  pub total_balance: f64,
  pub income: f64,
  pub expenses: f64,
  pub net: f64,
  pub budget: Vec<BudgetRow>,
  pub goals: Vec<GoalRow>,
  pub subscriptions: Vec<SubscriptionRow>,
  pub category_spend: Vec<CategorySpend>,
  pub trend: Vec<TrendPoint>,
  pub balance_trend: Vec<BalancePoint>,
}
