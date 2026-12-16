import { openDb } from "./driver";
import type { DB } from "./driver-types";

export type { DB };

export type TxType = "income" | "expense";

export interface Tx {
  id: string;
  type: TxType;
  description: string;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  paid: boolean;
  reminder: boolean;
  debtId: string | null;
  installmentNo: number | null;
  isDemo: boolean;
  notes: string;
  recurring: boolean;
  recurGroup: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TxInput {
  recurring?: boolean;
  type: TxType;
  description: string;
  amount: number;
  category: string;
  date: string;
  paid: boolean;
  reminder?: boolean;
  notes?: string;
  debtId?: string | null;
  installmentNo?: number | null;
  isDemo?: boolean;
}

export interface Debt {
  id: string;
  name: string;
  category: string;
  installmentValue: number;
  installmentCount: number;
  paidInstallments: number;
  nextDueDate: string; // YYYY-MM-DD
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  // computed
  totalAmount: number;
  paidTotal: number;
  remaining: number;
  pct: number;
  completed: boolean;
  nextInstallmentNo: number;
}

export interface DebtInput {
  name: string;
  category: string;
  installmentValue: number;
  installmentCount: number;
  nextDueDate: string;
  isDemo?: boolean;
}

export interface MonthSummary {
  income: number;
  expense: number;
  incomePaid: number;
  expensePaid: number;
}

export interface UpcomingItem {
  key: string;
  kind: "tx" | "debt";
  id: string;
  name: string;
  amount: number;
  date: string;
  category: string;
  isDemo: boolean;
}

export interface CategorySlice {
  category: string;
  total: number;
  pct: number;
}

export interface MonthPoint {
  month: string;
  income: number;
  expense: number;
}

export interface BackupFile {
  app: string;
  version: number;
  exported_at: string;
  transactions: Record<string, unknown>[];
  debts: Record<string, unknown>[];
}

let dbPromise: Promise<DB> | null = null;

export function getDb(): Promise<DB> {
  if (!dbPromise) dbPromise = openDb();
  return dbPromise;
}

/** Local ID generator (no external deps). */
export function randomId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 11)}`;
}

export async function initDb(): Promise<void> {
  const db = await getDb();
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY NOT NULL,
      type TEXT NOT NULL,
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      date TEXT NOT NULL,
      paid INTEGER NOT NULL DEFAULT 1,
      reminder INTEGER NOT NULL DEFAULT 0,
      debt_id TEXT,
      installment_no INTEGER,
      is_demo INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      deleted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(date);
    CREATE INDEX IF NOT EXISTS idx_tx_paid ON transactions(paid);
    CREATE INDEX IF NOT EXISTS idx_tx_demo ON transactions(is_demo);
    CREATE TABLE IF NOT EXISTS debts (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      installment_value REAL NOT NULL,
      installment_count INTEGER NOT NULL,
      paid_installments INTEGER NOT NULL DEFAULT 0,
      next_due_date TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      deleted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
  `);
  // Migrations (v2): recurring monthly transactions. ALTER fails if the column exists.
  for (const sql of [
    `ALTER TABLE transactions ADD COLUMN recurring INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE transactions ADD COLUMN recur_group TEXT`,
  ]) {
    try {
      await db.execAsync(sql);
    } catch {
      // column already exists
    }
  }
  await db.execAsync(`CREATE INDEX IF NOT EXISTS idx_tx_recur ON transactions(recur_group);`);
}
